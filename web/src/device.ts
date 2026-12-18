// The panel's view of the amp, straight on top of cata-core and Web MIDI in this tab.
// A paired phone uses a second implementation with the same members (pair/remote.ts).

import {
	Amp,
	type AmpInfo,
	type AmpState,
	amountNameOf,
	amountScaleOf,
	catalyst60,
	type ParamName,
	PRESET_SLOTS,
	readSet,
	type Slot,
	type Sound,
	type Tone,
	toneToItems,
} from "cata-core";
import { PAIR_LINK, pairingToJoin, RemoteDevice } from "./pair/remote.ts";
import { type AmpPorts, openAmp } from "./webmidi.ts";

export type Section = "amp" | "global" | Slot;

export interface Snapshot {
	/** Everything the amp is set to; empty until it has been read. */
	state: AmpState;
	presetName: string | null;
	/** Names of presets 1A ... 6B. */
	presetNames: readonly string[];
	/** The loaded preset: 0 = Manual, 1-12 = 1A ... 6B; null if not known. */
	presetIndex: number | null;
	/** What the amp said it is; null until connected. */
	info: AmpInfo | null;
	/** Raw values of Catalyst system settings used to diagnose footswitch assignments and Momentary mode. */
	systemSettings: { setting22: number | null; setting23: number | null; setting24: number | null };
	midi: { port: string | null; state: "idle" | "connecting" | "connected" | "lost"; message?: string };
}

const SOUND_FORMAT = "cata-sound";

/** A sound as a file: this project's own format, with the names and units the panel shows. */
export interface SoundFile {
	format: typeof SOUND_FORMAT;
	version: 1;
	name: string;
	tone: Tone;
	amp: Record<string, number | boolean>;
	fx1: Record<string, number | boolean>;
	fx2: Record<string, number | boolean>;
	global: Record<string, number | boolean>;
}

const section = (part: unknown): Record<string, unknown> =>
	part && typeof part === "object" ? (part as Record<string, unknown>) : {};

type Listener = (snapshot: Snapshot) => void;

class Device {
	#amp: Amp | null = null;
	#ports: AmpPorts | null = null;
	#midi: Snapshot["midi"] = { port: null, state: "idle" };
	readonly #listeners = new Set<Listener>();

	get connected(): boolean {
		return this.#amp !== null && this.#midi.state === "connected";
	}

	/** Call the listener now and after every change. Returns a function that stops it. */
	subscribe(listener: Listener): () => void {
		this.#listeners.add(listener);
		listener(this.snapshot());
		return () => this.#listeners.delete(listener);
	}

	snapshot(): Snapshot {
		return {
			state: this.#amp?.state ?? { tone: {}, amp: {}, global: {}, fx1: {}, fx2: {} },
			presetName: this.#amp?.presetName ?? null,
			presetNames: [...(this.#amp?.presetNames ?? [])],
			presetIndex: this.#amp?.presetIndex ?? null,
			info: this.connected ? (this.#amp?.info ?? null) : null,
			systemSettings: {
				setting22: this.#amp?.systemRaw.get(22) ?? null,
				setting23: this.#amp?.systemRaw.get(23) ?? null,
				setting24: this.#amp?.systemRaw.get(24) ?? null,
			},
			midi: this.#midi,
		};
	}

	/**
	 * Ask the browser for the amp (this one, by its output port's id, if several are connected) and read
	 * everything from it. Needs a click the first time: browsers require one for MIDI.
	 */
	async connect(id?: string): Promise<void> {
		if (this.#amp) return;
		this.#status({ port: null, state: "connecting" });
		try {
			const ports = await openAmp(id);
			this.#ports = ports;
			ports.onDisconnect(() => void this.#drop("lost", "The amp was disconnected."));
			const amp = new Amp(ports.transport, {
				onChange: () => this.#emit(),
				onLost: () => void this.#drop("lost", "The amp stopped answering."),
			});
			this.#amp = amp;
			await amp.connect();
			this.#status({ port: ports.name, state: "connected" });
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			await this.#drop("idle", message);
			throw error;
		}
	}

	async disconnect(): Promise<void> {
		await this.#drop("idle");
	}

	/** Set one main control: a knob (0-100), a switch, or a model by name. */
	async setParam(name: ParamName, value: number | boolean | string): Promise<void> {
		const amp = this.#need();
		// Where the big knob moves in fixed steps (a pitch interval), MIDI's 128 steps cannot reach every
		// one of them, so it goes through the editor protocol, which sets the stored value exactly.
		const slot = name === "fx1Amount" ? "fx1" : name === "fx2Amount" ? "fx2" : null;
		const model = slot && amp.state.tone[slot === "fx1" ? "fx1Model" : "fx2Model"];
		if (slot && model && amountScaleOf(model)) {
			if (!(await amp.setEffect(slot, amountNameOf(model), Number(value)))) {
				throw new Error("The amp did not confirm the change.");
			}
			return;
		}
		await amp.setTone({ [name]: value } as Tone);
	}

	/** Set one advanced setting, in the units the panel shows. */
	async setSetting(where: Section, name: string, value: number | boolean): Promise<void> {
		const amp = this.#need();
		let ok: boolean;
		if (where === "amp") ok = await amp.setAmpSetting(name as keyof typeof catalyst60.ampDeep, value);
		else if (where === "global" && name === "Tempo") ok = await amp.setTempo(Number(value));
		else if (where === "global") ok = await amp.setGlobal(name as "CabMicEnable", Boolean(value));
		else ok = await amp.setEffect(where, name, value);
		if (!ok) throw new Error(`The amp did not confirm ${name}.`);
	}

	/** Set FS1 global assignment using the values mapped on Catalyst 100 firmware 2.02. */
	async setFootswitch1Assignment(value: number): Promise<void> {
		if (!(await this.#need().setFootswitch1Assignment(value))) {
			throw new Error("The amp did not confirm the FS1 assignment.");
		}
	}

	/** Set FS2 global assignment using the values mapped on Catalyst 100 firmware 2.02. */
	async setFootswitch2Assignment(value: number): Promise<void> {
		if (!(await this.#need().setFootswitch2Assignment(value))) {
			throw new Error("The amp did not confirm the FS2 assignment.");
		}
	}

	/** Send the experimental FS1 position mapping: off = PC 0; on = CC 30 value 0. */
	async sendFootswitch1Position(on: boolean): Promise<void> {
		await this.#need().sendFootswitch1Position(on);
	}

	/** Load a preset: 0 = Manual, 1-12 = 1A ... 6B. */
	async recall(index: number): Promise<void> {
		if (!(await this.#need().recall(index))) throw new Error("The amp did not confirm the preset change.");
	}

	/** The current sound, from memory: what was read last and every change since. */
	currentSound(): Sound {
		return this.#need().currentSound();
	}

	/** The current sound, read again from the amp where memory is not complete. */
	async readSound(): Promise<Sound> {
		return this.#need().readSound();
	}

	/** Make a sound the current one on the amp. It is not saved. Returns how many settings were not confirmed. */
	async loadSound(sound: Sound): Promise<number> {
		return this.#need().loadSound(sound);
	}

	/** Write a sound into preset 1-12, replacing what is there. Returns how many settings were not confirmed. */
	async writeSlot(index: number, sound: Sound): Promise<number> {
		return this.#need().writeSlot(index, sound);
	}

	/** Ask the amp which preset is loaded, and read everything again if that changed. */
	async checkPreset(): Promise<void> {
		await this.#need().checkPreset();
	}

	/** Read everything from the amp again. */
	async read(): Promise<void> {
		await this.#need().refresh();
	}

	/** Save the current sound into a slot ("1A" ... "6B"), optionally under a new name. Overwrites the slot. */
	async save(slot: string, name?: string): Promise<void> {
		const index = PRESET_SLOTS.indexOf(slot as (typeof PRESET_SLOTS)[number]) + 1;
		if (!index) throw new Error(`Unknown preset slot ${slot}`);
		if (!(await this.#need().save(index, name || undefined))) {
			throw new Error("The amp did not confirm the save.");
		}
	}

	/** The current sound as a Catalyst Edit preset file (.catl6p). */
	async exportPreset(): Promise<{ name: string; text: string }> {
		return this.#need().exportPreset();
	}

	/** All twelve presets as a Catalyst Edit set file (.catl6a). Loads each preset in turn to read it. */
	async exportSet(onProgress?: (done: number) => void): Promise<string> {
		return this.#need().exportSet("Cata presets", onProgress);
	}

	/** The names of the twelve presets in a set file, 1A first. Throws if the file is not a usable set. */
	async setNames(text: string): Promise<string[]> {
		const set = await readSet(text);
		for (const preset of set.presets) toneToItems(preset.tone); // refuse a set the amp could not take
		return set.presets.map((preset) => preset.name);
	}

	/** Write a set file into all twelve presets of the amp. Returns what was not confirmed. */
	async importSet(text: string, onProgress?: (done: number) => void): Promise<string[]> {
		return this.#need().importSet(text, undefined, onProgress);
	}

	/**
	 * Send a sound from a file to the amp: a Catalyst Edit preset (.catl6p) or this panel's own format.
	 * Returns what could not be applied; nothing is saved to a slot.
	 */
	async importFile(text: string): Promise<string[]> {
		const amp = this.#need();
		let parsed: unknown;
		try {
			parsed = JSON.parse(text);
		} catch {
			throw new Error("Cannot read this file as a sound.");
		}
		if ((parsed as { format?: unknown } | null)?.format === SOUND_FORMAT) return this.importSound(parsed);
		const { failed } = await amp.importPreset(text);
		return failed ? [`the amp did not confirm ${failed} setting${failed > 1 ? "s" : ""}`] : [];
	}

	/** The current sound as a plain object, in this project's own file format. */
	exportSound(): SoundFile {
		const amp = this.#need();
		const { tone, amp: ampSettings, global, fx1, fx2 } = amp.state;
		return {
			format: SOUND_FORMAT,
			version: 1,
			name: amp.presetName ?? "",
			tone: { ...tone },
			amp: { ...ampSettings },
			fx1: { ...fx1 },
			fx2: { ...fx2 },
			global: { ...global },
		};
	}

	/** Send a sound from a file to the amp. Returns what could not be applied; nothing is saved to a slot. */
	async importSound(file: unknown): Promise<string[]> {
		const amp = this.#need();
		const sound = file as Partial<SoundFile> | null;
		if (!sound || typeof sound !== "object" || sound.format !== SOUND_FORMAT) {
			throw new Error("This is not a Cata sound file.");
		}
		const problems: string[] = [];
		const tone: Record<string, unknown> = {};
		for (const [name, value] of Object.entries(section(sound.tone))) {
			const param = (catalyst60.params as Record<string, { kind: string } | undefined>)[name];
			const fits =
				param?.kind === "knob"
					? typeof value === "number" && value >= 0 && value <= 100
					: param?.kind === "switch"
						? typeof value === "boolean"
						: param?.kind === "choice" && typeof value === "string";
			if (fits) tone[name] = value;
			else problems.push(`${name}: not a valid value`);
		}
		const settings = (part: unknown) =>
			Object.fromEntries(
				Object.entries(section(part)).filter(([, v]) => typeof v === "number" || typeof v === "boolean"),
			) as Record<string, number | boolean>;
		const applied = await amp.apply({
			tone: tone as Tone,
			amp: settings(sound.amp),
			fx1: settings(sound.fx1),
			fx2: settings(sound.fx2),
			global: settings(sound.global),
		});
		return [...problems, ...applied];
	}

	#need(): Amp {
		if (!this.#amp || !this.connected) throw new Error("Not connected to the amp.");
		return this.#amp;
	}

	async #drop(state: "idle" | "lost", message?: string): Promise<void> {
		this.#amp?.disconnect();
		await this.#ports?.close().catch(() => undefined);
		this.#amp = null;
		this.#ports = null;
		this.#status({ port: null, state, ...(message ? { message } : {}) });
	}

	#status(midi: Snapshot["midi"]): void {
		this.#midi = midi;
		this.#emit();
	}

	#emit(): void {
		const snapshot = this.snapshot();
		for (const listener of this.#listeners) listener(snapshot);
	}
}

/** What the panel uses: the amp in this tab, or one on a paired computer (pair/remote.ts). */
export type DeviceApi = { [K in keyof Device]: Device[K] };

const joining = pairingToJoin();

/** In a paired phone's tab: its connection to the computer. Null in a tab that has the amp itself. */
export const remote: RemoteDevice | null = joining ? new RemoteDevice(joining) : null;

export const device: DeviceApi = remote ?? new Device();

// A new pairing link opened in this tab (a scanned code, for example) changes only the part after #:
// start that pairing.
window.addEventListener("hashchange", () => {
	const code = PAIR_LINK.exec(location.hash)?.[1];
	if (!code) return;
	if (remote) remote.pairWith(code);
	else location.reload();
});
