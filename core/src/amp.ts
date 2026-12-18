// The amp as an object: connect, read everything once, then stay in step with it.

import type { Sound } from "./bank.js";
import { canonicalTone, controlChangeBytes, type Tone, toneToControlChanges } from "./cc.js";
import { FAMILY, MODELS } from "./codec.js";
import { ValueType } from "./commands.js";
import { catalyst60 } from "./data/catalyst60.js";
import {
	expressionIds,
	type Item,
	presetFromValues,
	presetToItems,
	toneFromValues,
	toneToItems,
} from "./preset.js";
import { Session, SessionError, type Transport } from "./session.js";
import { type PresetSet, readSet, writeSet } from "./set.js";
import {
	decodeSetting,
	encodeSetting,
	findSetting,
	isAmountName,
	type SettingValue,
	settingsOf,
} from "./settings.js";
import { type AmpState, absorb, baseIds, emptyState, modelIds, type Slot } from "./state.js";
import { roundHalfEven } from "./util.js";

const MODEL_OF = { fx1: "fx1Model", fx2: "fx2Model" } as const;
const TEMPO_MS = { min: 250, max: 3000 }; // 240 to 20 beats per minute
const sleep = (ms: number) => new Promise<void>((resolve) => void setTimeout(resolve, ms));

/** What the amp says it is, and whether that is what this library's tables were made for. */
export interface AmpInfo {
	/** The model the amp says it is, e.g. "Catalyst 100"; null if it did not say, or is not a Catalyst. */
	name: string | null;
	/**
	 * True if the amp answered as a Catalyst 60, 100 or 200. They have the same MIDI table for firmware 2,
	 * so the tables should fit all three; the Catalyst 60 and the Catalyst 100 are tested.
	 */
	model: boolean;
	/** Firmware as text, e.g. "2.02"; null if the amp did not say. */
	firmware: string | null;
	/** True if the amp is one of the models and firmware this library was tested on. */
	tested: boolean;
}

/** The models and firmware the tables were made for and tested on. */
export const TESTED = {
	models: ["Catalyst 60", "Catalyst 100"],
	firmware: firmwareText(catalyst60.file.deviceVersion),
} as const;

/**
 * The device number from a MIDI identity reply (F0 7E ch 06 02, maker, family, member, version): family
 * and member as one number, the same one a preset file carries. Null if the message is not such a reply.
 */
function deviceOf(identity: Uint8Array | null): number | null {
	if (
		!identity ||
		identity.length < 12 ||
		identity[1] !== 0x7e ||
		identity[3] !== 0x06 ||
		identity[4] !== 0x02
	) {
		return null;
	}
	const pair = (at: number) => (identity[at] ?? 0) | ((identity[at + 1] ?? 0) << 7);
	return (pair(8) << 16) | pair(10);
}

function firmwareText(version: number): string {
	return `${version >>> 24}.${String((version >>> 16) & 0xff).padStart(2, "0")}`;
}

/** Ask the amp what it is: its model, and its firmware. */
async function introduce(session: Session): Promise<AmpInfo> {
	await session.hello();
	const version = await session.firmware();
	const device = deviceOf(await session.identify());
	const name = device !== null && device >>> 16 === FAMILY ? (MODELS[device & 0xffff] ?? null) : null;
	const models: readonly string[] = TESTED.models;
	return {
		name,
		model: name !== null,
		firmware: version === null ? null : firmwareText(version),
		tested: name !== null && models.includes(name) && version === catalyst60.file.deviceVersion,
	};
}

/**
 * Ask an amp what it is, before connecting to it: its model and firmware, and whether that is what this
 * library was tested on. Reads and changes nothing else. Throws if the amp does not answer.
 */
export async function probe(transport: Transport, options: { timeoutMs?: number } = {}): Promise<AmpInfo> {
	const session = new Session(
		transport,
		options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs },
	);
	try {
		return await introduce(session);
	} finally {
		session.close();
	}
}

const RECALL_SETTLE_MS = 250;

/** Presets 1A ... 6B, in the amp's order (index 1-12). */
export const PRESET_SLOTS = ["1A", "1B", "2A", "2B", "3A", "3B", "4A", "4B", "5A", "5B", "6A", "6B"] as const;

export interface AmpOptions {
	/** Called after every change of `state`, `presetName` or `presetNames`. */
	onChange?: (amp: Amp) => void;
	/** Called once when the amp stops answering (switched off, unplugged, or taken by another editor). */
	onLost?: () => void;
	/** The amp only announces changes for about 5 s after a command, so one is sent this often. Default 3000. */
	keepAliveMs?: number;
	/** How long to wait for the answer to one command. Default 1000. */
	timeoutMs?: number;
	/** MIDI channel for control changes, 1-16. Default 1, the amp's default. */
	midiChannel?: number;
}

export class Amp {
	readonly session: Session;
	state: AmpState = emptyState();
	/** Name of the current sound, or null if the amp did not say. */
	presetName: string | null = null;
	/** Names of presets 1A ... 6B, in the order of PRESET_SLOTS. */
	presetNames: string[] = [];
	/** Index of the loaded preset: 0 = Manual, 1-12 = 1A ... 6B. */
	presetIndex: number | null = null;
	/** What the amp reported about itself on connect. */
	info: AmpInfo | null = null;
	/** Every value as the amp stores it, by parameter id, from the last full read and later reports. */
	readonly raw = new Map<number, number>();
	/** Read-only system settings discovered while identifying Catalyst footswitch assignments. */
	readonly systemRaw = new Map<number, number>();

	readonly #onChange: ((amp: Amp) => void) | undefined;
	readonly #onLost: (() => void) | undefined;
	readonly #keepAliveMs: number;
	readonly #transport: Transport;
	readonly #midiChannel: number;
	#timer: unknown = null;
	#lastCommand = 0;
	#working = 0;
	#queue: Promise<unknown> = Promise.resolve();

	constructor(transport: Transport, options: AmpOptions = {}) {
		this.#onChange = options.onChange;
		this.#onLost = options.onLost;
		this.#keepAliveMs = options.keepAliveMs ?? 3000;
		this.#transport = transport;
		this.#midiChannel = options.midiChannel ?? 1;
		this.session = new Session(transport, {
			...(options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs }),
			onReport: (report) => {
				this.raw.set(report.id, report.value);
				this.state = absorb(this.state, new Map([[report.id, report.value]]));
				this.#onChange?.(this);
			},
		});
	}

	/** Introduce ourselves, read the amp's whole state, and start following its changes. */
	async connect(): Promise<void> {
		this.info = await introduce(this.session);
		await this.refresh();
		this.#timer = setInterval(() => void this.#keepAlive(), Math.max(50, this.#keepAliveMs / 4));
	}

	/** Stop following. The transport itself stays open; closing it is the shell's job. */
	disconnect(): void {
		if (this.#timer !== null) clearInterval(this.#timer);
		this.#timer = null;
		this.session.close();
	}

	/** Read every known setting and the preset names from the amp. */
	refresh(): Promise<void> {
		return this.#exclusive(() => this.#refresh());
	}

	async #refresh(): Promise<void> {
		const raw = new Map<number, number | boolean | null>();
		for (const id of baseIds()) raw.set(id, await this.session.get(id));
		// Which advanced settings exist depends on the models that are loaded.
		for (const id of modelIds(raw)) raw.set(id, await this.session.get(id));
		const names: string[] = [];
		for (let index = 1; index <= PRESET_SLOTS.length; index++) {
			names.push((await this.session.presetName(index)) ?? "");
		}
		this.presetNames = names;
		this.presetName = await this.session.presetName();
		this.presetIndex = await this.session.currentPreset();
		// These system settings are read-only diagnostics for the Catalyst footswitch controls.
		// 22 = FS1 assignment and 23 = FS2 assignment, established through firmware 2.02 readbacks.
		// 24 is probed as a possible adjacent global setting for the Momentary option; its meaning
		// remains unverified and it is never written by this application.
		const systemRaw = new Map<number, number>();
		for (const id of [22, 23, 24]) {
			const value = await this.session.systemGet(id);
			if (value !== null) systemRaw.set(id, value);
		}
		// The expression-pedal assignments belong to a preset file, though the panel does not show them.
		for (const id of expressionIds()) raw.set(id, await this.session.get(id));
		this.raw.clear();
		for (const [id, value] of raw) if (value !== null) this.raw.set(id, Number(value));
		this.systemRaw.clear();
		for (const [id, value] of systemRaw) this.systemRaw.set(id, value);
		this.state = absorb(emptyState(), raw);
		this.#touch();
		this.#onChange?.(this);
	}

	/**
	 * Ask the amp which preset is loaded. If that is another one than last known (picked with the amp's
	 * own buttons, say), read everything again. True if it was another one.
	 */
	async checkPreset(): Promise<boolean> {
		// in the middle of loading or writing presets, a read would mix two of them
		if (this.#working) return false;
		const index = await this.session.currentPreset();
		if (index === null || index === this.presetIndex) return false;
		await sleep(RECALL_SETTLE_MS);
		await this.refresh();
		return true;
	}

	/** Load a preset (0 = Manual, 1-12 = 1A ... 6B) and read the state it brings. */
	recall(index: number): Promise<boolean> {
		return this.#exclusive(() => this.#recall(index));
	}

	async #recall(index: number): Promise<boolean> {
		const ok = await this.session.recall(index);
		// The amp announces the new preset's settings for a moment after it confirms. Read only once that
		// has passed, or a late announcement of the old sound lands on top of what was read.
		if (ok) {
			await sleep(RECALL_SETTLE_MS);
			await this.#refresh();
		}
		return ok;
	}

	/** Name the current sound (optional) and save it into preset 1-12. Overwrites what is there. */
	async save(index: number, name?: string): Promise<boolean> {
		return this.#exclusive(async () => {
			if (name !== undefined && !(await this.session.setName(name))) return false;
			const ok = await this.session.store(index);
			await sleep(150); // the amp announces the save; let that pass before the next command
			if (ok) {
				this.presetNames[index - 1] =
					(await this.session.presetName(index)) ?? this.presetNames[index - 1] ?? "";
				this.presetName = await this.session.presetName();
				this.presetIndex = await this.session.currentPreset();
				this.#onChange?.(this);
			}
			this.#touch();
			return ok;
		});
	}

	/**
	 * Set main controls. They go out as MIDI control changes, the interface Line 6 documents.
	 * Throws a RangeError for an unknown model name.
	 */
	setTone(tone: Tone): Promise<void> {
		return this.#exclusive(() => this.#setTone(tone));
	}

	async #setTone(tone: Tone): Promise<void> {
		const wanted = canonicalTone(tone);
		const messages = toneToControlChanges(wanted);
		const next: AmpState = { ...this.state, tone: { ...this.state.tone, ...wanted } };
		// A newly loaded model starts from its factory settings: forget the old model's advanced values
		// before sending, so that what the amp announces for the new one is kept.
		for (const slot of ["fx1", "fx2"] as const) {
			const model = wanted[MODEL_OF[slot]];
			if (model !== undefined && model !== this.state.tone[MODEL_OF[slot]]) next[slot] = {};
		}
		this.state = next;
		for (const message of messages) {
			await this.#transport.send(controlChangeBytes(message, this.#midiChannel));
			await sleep(message.pauseMs);
		}
		this.#onChange?.(this);
	}

	/**
	 * Set one advanced setting of the model in Effect 1 or 2, by name and in the units a person uses.
	 * True if the amp acknowledged. Throws a RangeError for an unknown name or a value out of range.
	 */
	setEffect(slot: Slot, name: string, value: SettingValue | string): Promise<boolean> {
		return this.#exclusive(() => this.#setEffect(slot, name, value));
	}

	async #setEffect(slot: Slot, name: string, value: SettingValue | string): Promise<boolean> {
		const model = this.state.tone[MODEL_OF[slot]];
		if (!model) throw new SessionError(`The model in ${slot} is not known yet. Call refresh() first.`);
		if (isAmountName(model, name)) {
			// Intensity, Octave and Fuzz (and every model's mix) are the slot's amount knob.
			const amount = slot === "fx1" ? "fx1Amount" : "fx2Amount";
			const percent = Number(value);
			if (!(percent >= 0 && percent <= 100)) throw new RangeError(`${name}: percent must be 0-100`);
			const stored = roundHalfEven((percent * 255) / 100);
			const done = await this.#set(catalyst60.params[amount].editor.id, ValueType.Int, stored);
			const shown = roundHalfEven((stored * 100) / 255);
			return this.#applied(done, { tone: { ...this.state.tone, [amount]: shown } });
		}
		const settings = settingsOf(model);
		const setting = findSetting(model, name);
		const stored = encodeSetting(setting, value);
		const changed: Record<string, SettingValue> = {};
		const ok = await this.#set(setting.id, ValueType.Int, stored);
		if (ok) changed[setting.name] = decodeSetting(setting, stored);
		// An explicit time or rate only applies with tempo sync off.
		const sync = settings.find((s) => s.name === "TempoSync");
		if (
			ok &&
			sync &&
			settings[settings.indexOf(sync) - 1] === setting &&
			this.state[slot].TempoSync !== false
		) {
			if (await this.#set(sync.id, ValueType.Int, 0)) changed.TempoSync = false;
		}
		return this.#applied(ok, { [slot]: { ...this.state[slot], ...changed } });
	}

	/** Set Sag, Bias or BiasX (0-100) or HumEnable (on/off). */
	setAmpSetting(name: keyof typeof catalyst60.ampDeep, value: SettingValue): Promise<boolean> {
		return this.#exclusive(() => this.#setAmpSetting(name, value));
	}

	async #setAmpSetting(name: keyof typeof catalyst60.ampDeep, value: SettingValue): Promise<boolean> {
		const isSwitch = name === "HumEnable";
		const number = Number(value);
		if (!isSwitch && !(number >= 0 && number <= 100)) throw new RangeError(`${name}: percent must be 0-100`);
		const stored = isSwitch ? Number(Boolean(value)) : roundHalfEven((number * 255) / 100);
		const ok = await this.#set(catalyst60.ampDeep[name].id, ValueType.Int, stored);
		const shown = isSwitch ? Boolean(value) : roundHalfEven((stored * 100) / 255);
		return this.#applied(ok, { amp: { ...this.state.amp, [name]: shown } });
	}

	/** Set the tempo for synced effects, in beats per minute (20-240). */
	setTempo(bpm: number): Promise<boolean> {
		return this.#exclusive(() => this.#setTempo(bpm));
	}

	async #setTempo(bpm: number): Promise<boolean> {
		const ms = roundHalfEven(60000 / bpm);
		if (!(ms >= TEMPO_MS.min && ms <= TEMPO_MS.max))
			throw new RangeError("Tempo must be between 20 and 240 BPM");
		const ok = await this.#set(catalyst60.global.TempoMs.id, ValueType.Int, ms);
		return this.#applied(ok, { global: { ...this.state.global, Tempo: Math.round(600000 / ms) / 10 } });
	}

	/** Switch the cabinet and mic simulation, or the volume pedal position, on or off. */
	setGlobal(name: "CabMicEnable" | "VolumePedalPost", on: boolean): Promise<boolean> {
		return this.#exclusive(() => this.#setGlobal(name, on));
	}

	async #setGlobal(name: "CabMicEnable" | "VolumePedalPost", on: boolean): Promise<boolean> {
		const ok = await this.#set(catalyst60.global[name].id, ValueType.Bool, on);
		return this.#applied(ok, { global: { ...this.state.global, [name]: on } });
	}

	/** Set FS1 global assignment. Values are based on Catalyst 100 firmware 2.02 readbacks. */
	setFootswitch1Assignment(value: number): Promise<boolean> {
		return this.#setFootswitchAssignment(22, value, "FS1");
	}

	/** Set FS2 global assignment. Values are based on Catalyst 100 firmware 2.02 readbacks. */
	setFootswitch2Assignment(value: number): Promise<boolean> {
		return this.#setFootswitchAssignment(23, value, "FS2");
	}

	async #setFootswitchAssignment(id: 22 | 23, value: number, label: string): Promise<boolean> {
		return this.#exclusive(async () => {
			if (!Number.isInteger(value) || value < 0 || value > 7) {
				throw new RangeError(`${label} assignment must be an integer from 0 to 7`);
			}
			const ok = await this.session.systemSet(id, value);
			this.#touch();
			if (ok) {
				this.systemRaw.set(id, value);
				this.#onChange?.(this);
			}
			return ok;
		});
	}

	/**
	 * Send the FS1 position mapping used by the original software:
	 * off = Program Change 0; on = Control Change 30 with value 0.
	 * Uses the configured MIDI channel (1-16).
	 */
	sendFootswitch1Position(on: boolean): Promise<void> {
		return this.#exclusive(async () => {
			const channel = this.#midiChannel - 1;
			const message = on
				? new Uint8Array([0xb0 | channel, 30, 0])
				: new Uint8Array([0xc0 | channel, 0]);
			await this.#transport.send(message);
			this.#touch();
		});
	}

	/**
	 * Apply a whole sound: main controls first, then every advanced setting. Returns what could not be
	 * applied, in words; an empty list means everything was confirmed.
	 */
	async apply(sound: Partial<AmpState>): Promise<string[]> {
		return this.#exclusive(async () => {
			const problems: string[] = [];
			const attempt = async (label: string, work: () => Promise<boolean>) => {
				try {
					if (!(await work())) problems.push(`${label}: the amp did not confirm it`);
				} catch (error) {
					problems.push(`${label}: ${error instanceof Error ? error.message : String(error)}`);
				}
			};
			const tone = sound.tone ?? {};
			if (Object.keys(tone).length) {
				await this.#setTone(tone);
				// let the amp finish loading a model before its settings are sent
				if (tone.amp !== undefined || tone.fx1Model !== undefined || tone.fx2Model !== undefined)
					await sleep(300);
			}
			for (const [name, value] of Object.entries(sound.amp ?? {})) {
				if (name in catalyst60.ampDeep) {
					await attempt(`Amp ${name}`, () =>
						this.#setAmpSetting(name as keyof typeof catalyst60.ampDeep, value),
					);
				} else problems.push(`Amp ${name}: no such setting`);
			}
			for (const slot of ["fx1", "fx2"] as const) {
				const wanted = { ...sound[slot] };
				// in the amp's order, so that a time is set before tempo sync is switched
				for (const setting of settingsOf(this.state.tone[MODEL_OF[slot]] ?? "")) {
					const value = wanted[setting.name];
					delete wanted[setting.name];
					if (value !== undefined)
						await attempt(`${slot} ${setting.name}`, () => this.#setEffect(slot, setting.name, value));
				}
				for (const name of Object.keys(wanted))
					problems.push(`${slot} ${name}: the loaded model has no such setting`);
			}
			for (const [name, value] of Object.entries(sound.global ?? {})) {
				if (name === "Tempo") await attempt("Tempo", () => this.#setTempo(Number(value)));
				else if (name === "CabMicEnable" || name === "VolumePedalPost") {
					await attempt(name, () => this.#setGlobal(name, Boolean(value)));
				} else problems.push(`${name}: no such global setting`);
			}
			return problems;
		});
	}

	/** The current sound as a Catalyst Edit preset file (.catl6p). Reads the amp first, so the file is exact. */
	async exportPreset(name?: string): Promise<{ name: string; text: string }> {
		return this.#exclusive(async () => {
			await this.#refresh();
			const title = name ?? this.presetName ?? "";
			return { name: title, text: presetFromValues(this.raw, title, undefined, this.#device()) };
		});
	}

	/**
	 * Put the sound of a Catalyst Edit preset file on the amp. It is not saved to a slot.
	 * Returns the preset's name and how many settings the amp did not confirm.
	 */
	async importPreset(text: string): Promise<{ name: string; failed: number }> {
		return this.#exclusive(async () => {
			const { name, items, modelsDone } = presetToItems(text);
			const failed = (await this.#send(items, modelsDone)).length;
			await this.#refresh();
			return { name, failed };
		});
	}

	/** The current sound, from what was last read and every change since. Throws if the amp was not read yet. */
	currentSound(): Sound {
		return { name: this.presetName ?? "", tone: toneFromValues(this.raw) };
	}

	/**
	 * The current sound, read again from the amp where memory is not complete. That happens when the amp
	 * announces a new model after the last full read: the new model's settings were never read.
	 */
	readSound(): Promise<Sound> {
		return this.#exclusive(() => this.#readSound());
	}

	async #readSound(): Promise<Sound> {
		try {
			return this.currentSound();
		} catch {
			await this.#refresh();
			return this.currentSound();
		}
	}

	/**
	 * Make a sound the current one on the amp, under its name. It is not saved to a slot.
	 * Returns how many settings the amp did not confirm.
	 */
	async loadSound(sound: Sound): Promise<number> {
		return this.#exclusive(async () => {
			const { items, modelsDone } = toneToItems(sound.tone);
			const failed = await this.#send(items, modelsDone);
			await this.session.setName(sound.name);
			await this.#refresh();
			return failed.length;
		});
	}

	/**
	 * Write a sound into preset 1-12. OVERWRITES the slot. The sound also becomes the current one, and the
	 * slot the loaded preset. If the amp does not confirm a setting, nothing is saved: the slot keeps what
	 * it had, and this throws. It also throws if the save itself failed. Returns 0.
	 */
	async writeSlot(index: number, sound: Sound): Promise<number> {
		return this.#exclusive(async () => {
			const slot = PRESET_SLOTS[index - 1];
			const { items, modelsDone } = toneToItems(sound.tone);
			const failed = await this.#send(items, modelsDone, true);
			if (failed.length) {
				await this.#refresh(); // the amp plays a partly changed sound: show what it has
				throw new SessionError(`The amp did not confirm a setting of ${slot}. ${slot} was not saved.`);
			}
			const stored = (await this.session.setName(sound.name)) && (await this.session.store(index));
			await sleep(150);
			if (!stored) throw new SessionError(`The amp did not save preset ${slot}.`);
			await this.#refresh();
			return 0;
		});
	}

	/**
	 * All twelve presets as a Catalyst Edit set file (.catl6a). Each preset is loaded in turn to read it,
	 * so edits that were not saved are lost; the preset that was loaded is loaded again at the end.
	 */
	async exportSet(name: string, onProgress?: (done: number) => void): Promise<string> {
		return this.#exclusive(async () => {
			const before = this.presetIndex;
			const set: PresetSet = { name, presets: [] };
			try {
				for (let index = 1; index <= PRESET_SLOTS.length; index++) {
					if (!(await this.#recall(index))) {
						throw new SessionError(`The amp did not load preset ${PRESET_SLOTS[index - 1]}.`);
					}
					const sound = await this.#readSound();
					set.presets.push({ name: this.presetName ?? "", tone: sound.tone });
					onProgress?.(index);
				}
			} finally {
				await this.#recall(before ?? 0);
			}
			return writeSet(set, undefined, this.#device());
		});
	}

	/** The device number for files: the model of this amp, so that Catalyst Edit for that model takes them. */
	#device(): number {
		return (FAMILY << 16) | this.session.member;
	}

	/**
	 * Write the presets of a set file into the amp, like Restore in Catalyst Edit. OVERWRITES the slots:
	 * all twelve, or only those in `only` (1-12). A preset with a setting that the amp does not confirm is
	 * not saved: its slot keeps what it had. Returns one line for each preset that was not saved. If the
	 * amp stops answering, throws an error that says which slots were written.
	 */
	async importSet(
		text: string,
		only?: readonly number[],
		onProgress?: (done: number) => void,
	): Promise<string[]> {
		return this.#exclusive(async () => {
			const set = await readSet(text);
			// Read every preset first, so that a file with a bad preset changes nothing on the amp.
			const jobs = set.presets.map((preset, i) => ({
				index: i + 1,
				name: preset.name,
				...toneToItems(preset.tone),
			}));
			const wanted = jobs.filter((job) => !only || only.includes(job.index));
			const before = this.presetIndex;
			const problems: string[] = [];
			const written: string[] = [];
			let done = 0;
			try {
				for (const job of wanted) {
					const slot = PRESET_SLOTS[job.index - 1] ?? "";
					const failed = await this.#send(job.items, job.modelsDone, true);
					if (failed.length) {
						// no answer at all: the amp is gone, and the next presets would fail slowly too
						if ((await this.session.currentPreset()) === null) {
							throw new SessionError("The amp stopped answering.");
						}
						problems.push(`${slot}: not saved, the amp did not confirm a setting`);
					} else {
						const stored = (await this.session.setName(job.name)) && (await this.session.store(job.index));
						await sleep(150);
						if (stored) written.push(slot);
						else problems.push(`${slot}: not saved`);
					}
					onProgress?.(++done);
				}
			} catch (error) {
				const reason = error instanceof Error ? error.message : String(error);
				const list = written.length ? written.join(", ") : "none";
				throw new SessionError(`The import stopped. ${reason.replace(/\.?$/, ".")} Slots written: ${list}.`);
			} finally {
				// after a lost connection this fails too; the error above says more
				await this.#recall(before ?? 0).catch(() => false);
			}
			return problems;
		});
	}

	/**
	 * Send editor sets in order; one that is not confirmed is tried once more. Returns the ids that failed.
	 * With `stopAtFailure`, stops at the first one: for a sound that is not saved if anything fails.
	 */
	async #send(items: readonly Item[], modelsDone: number, stopAtFailure = false): Promise<number[]> {
		const failed: number[] = [];
		for (const [i, [id, type, value]] of items.entries()) {
			if (i === modelsDone) await sleep(300); // let the amp finish loading the models
			if (await this.#set(id, type as ValueType, value)) continue;
			await sleep(100);
			if (await this.#set(id, type as ValueType, value)) continue;
			failed.push(id);
			if (stopAtFailure) break;
		}
		return failed;
	}

	/** Set one stored value, and remember it when the amp confirms. */
	async #set(id: number, type: ValueType, stored: number | boolean): Promise<boolean> {
		const ok = await this.session.set(id, type, stored);
		if (ok) this.raw.set(id, Number(stored));
		return ok;
	}

	#applied(ok: boolean, change: Partial<AmpState>): boolean {
		this.#touch();
		if (ok) {
			this.state = { ...this.state, ...change };
			this.#onChange?.(this);
		}
		return ok;
	}

	/** Tell the follower a command just went out, so the next keep-alive can wait. */
	#touch(): void {
		this.#lastCommand = Date.now();
	}

	/**
	 * Run one operation on the amp, after the ones before it have finished. Two operations at the same time
	 * would mix their settings: two saves, for example, from the computer and a paired phone. While one
	 * runs or waits, the keep-alive does not ask which preset is loaded: a read in between would mix two.
	 * Operations call only the unlocked helpers (#refresh, #recall, ...), never a locked method.
	 */
	#exclusive<T>(work: () => Promise<T>): Promise<T> {
		this.#working++;
		const run = this.#queue.then(work).finally(() => {
			this.#working--;
		});
		this.#queue = run.catch(() => undefined);
		return run;
	}

	async #keepAlive(): Promise<void> {
		if (this.#working) return; // the operation's own commands keep the amp talking
		if (Date.now() - this.#lastCommand < this.#keepAliveMs) return;
		this.#touch();
		// Asking which preset is loaded keeps the amp's reports coming, and notices a channel picked with
		// the amp's own buttons; then everything is read again.
		const index = await this.session.currentPreset();
		if (index === null) {
			this.disconnect();
			this.#onLost?.();
			return;
		}
		if (index !== this.presetIndex) await this.refresh();
	}
}
