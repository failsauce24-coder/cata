// Everything the page shows, in one place: the amp's state as the device reports it, plus what is open
// on screen. Components read it with `useUi()` and change it through the functions exported here.

import {
	type AmpInfo,
	type AmpState,
	absorb,
	type Entry,
	emptyState,
	type ParamName,
	PRESET_SLOTS,
	type Slot,
	type Sound,
	TESTED,
	toneToItems,
	ValueType,
} from "cata-core";
import { useEffect, useState } from "preact/hooks";
import { demo } from "../demo.ts";
import { device, remote, type Section, type Snapshot } from "../device.ts";
import { type FoundAmp, probeAmp, watchAmps } from "../webmidi.ts";
import { slotWritten } from "./manager.ts";

/** A control's address: "gain" for a main control, "fx2/Decay" for an advanced setting. */
export type Key = ParamName | `${Section}/${string}`;
export type Value = number | boolean | string;
export type ThemeMode = "system" | "light" | "dark";
export type PhonePage = "gate" | "fx1" | "amp" | "fx2" | "out";

export interface ActiveKnobHud {
	label: string;
	value: string;
	was?: string;
	baseline?: string;
}

export interface PickerState {
	key: Key;
	label: string;
	options: readonly string[];
}

export interface SaveState {
	slot: string | null;
	name: string;
	busy: boolean;
}

/** A question before something that cannot be taken back; it stays open and shows progress while it runs. */
export interface AskState {
	title: string;
	/**
	 * Text (a leading ! makes it a warning), rows of presets (slot, name), a list of changes, or a list of
	 * preset names under a title. A name with `renamed` gets a number because the name is taken.
	 */
	lines: readonly (
		| string
		| readonly (readonly [string, string])[]
		| { changes: readonly Change[]; title?: string }
		| { names: readonly { name: string; renamed: boolean }[]; title: string }
	)[];
	action: string;
	/**
	 * A second choice. Usually something to do before the action, such as making a copy of what is about
	 * to be replaced; the question then stays open. With `ends`, it is another answer, and closes it.
	 */
	first?: {
		action: string;
		working: string;
		ends?: boolean;
		run: (progress: (done: number) => void) => Promise<void>;
	};
	/** A checkbox above the buttons, such as "Don't ask again". `set` runs at each change. */
	option?: { label: string; checked: boolean; set: (checked: boolean) => void };
	/** Which of the two is running. */
	step?: "first" | "action";
	/** The verb shown with the count while it runs, as in "Reading 3 of 12…". */
	working: string;
	run: (progress: (done: number) => void) => Promise<void>;
	busy: boolean;
	done: number;
}

export interface Ui {
	snap: Snapshot;
	toast: { text: string; kind: "ok" | "bad" } | null;
	picker: PickerState | null;
	save: SaveState | null;
	ask: AskState | null;
	/** The effect category whose models are being browsed in each slot, when it is not the loaded one. */
	browse: Partial<Record<Slot, string>>;
	sideOpen: boolean;
	sideWidth: number;
	reading: boolean;
	/** Explicit theme override or "system" to follow OS preference. */
	theme: ThemeMode;
	/** Active section on phone viewports. */
	phonePage: PhonePage;
	/** Live value HUD displayed above the finger while turning a knob. */
	activeKnob: ActiveKnobHud | null;
	/** Number of reversible parameter edits in the in-session undo stack. */
	undoCount: number;
	/** The twelve presets on the amp: what is saved in each, and its draft. */
	bank: Entry[];
	/** Presets kept in this browser. */
	library: { id: string; entry: Entry }[];
	/** The preset being played and edited, if it is one of the two lists. */
	current: { kind: "slot"; index: number } | { kind: "library"; id: string } | null;
	/** What the preset manager is doing with the amp at the moment, in words; null when it is idle. */
	working: string | null;
	/** The preset that is loading after a click on it, until the amp plays it. */
	loading: { kind: "slot"; index: number } | { kind: "library"; id: string } | null;
	/** The two slots that were swapped last, for the transition; `n` tells one swap from the next. */
	swapMark: { a: number; b: number; n: number } | null;
	/** A preset picked up with touch-and-hold; the next tap on a slot swaps (or copies) it there. */
	picked: { kind: "slot"; index: number } | { kind: "library"; id: string } | null;
	/** The preset whose dialog is open. */
	presetMenu: { kind: "slot"; index: number } | { kind: "library"; id: string } | null;
	/** The amps the browser can see; null until MIDI is allowed for this page (or on a paired phone). */
	amps: FoundAmp[] | null;
	/** What each of those amps said it is, by port id: undefined while asking, null if it could not be asked. */
	ampInfo: Record<string, AmpInfo | null | undefined>;
}

const SIDE_KEY = "cata.sidebar";
const WIDTH_KEY = "cata.sidebar.width";
const THEME_KEY = "cata.theme";
export const SIDE_WIDTH = { min: 240, max: 640 };
export const isNarrow = () => window.innerWidth < 1000;

function sideDefault(): boolean {
	try {
		const saved = localStorage.getItem(SIDE_KEY);
		if (saved !== null) return saved === "1";
	} catch {
		// storage can be blocked; the default below still works
	}
	return !isNarrow(); // open by default where there is room for it
}

function initialWidth(): number {
	try {
		const kept = Number(localStorage.getItem(WIDTH_KEY));
		if (kept >= SIDE_WIDTH.min && kept <= SIDE_WIDTH.max) return Math.round(kept);
	} catch {
		// fall back to default
	}
	return 284;
}

function initialTheme(): ThemeMode {
	try {
		const saved = localStorage.getItem(THEME_KEY);
		if (saved === "light" || saved === "dark" || saved === "system") return saved;
	} catch {
		// fall back to system
	}
	return "system";
}

function applyTheme(mode: ThemeMode): void {
	if (mode === "system") delete document.documentElement.dataset.theme;
	else document.documentElement.dataset.theme = mode;
}

const startTheme = initialTheme();
applyTheme(startTheme);
const startWidth = initialWidth();
document.documentElement.style.setProperty("--side-w", `${startWidth}px`);

let ui: Ui = {
	snap: device.snapshot(),
	toast: null,
	picker: null,
	save: null,
	ask: null,
	browse: {},
	sideOpen: sideDefault(),
	sideWidth: startWidth,
	reading: false,
	theme: startTheme,
	phonePage: "amp",
	activeKnob: null,
	undoCount: 0,
	bank: PRESET_SLOTS.map(() => ({ saved: null, draft: null })),
	library: [],
	current: null,
	working: null,
	loading: null,
	swapMark: null,
	picked: null,
	presetMenu: null,
	amps: null,
	ampInfo: {},
};
const listeners = new Set<() => void>();

export function update(patch: Partial<Ui>): void {
	ui = { ...ui, ...patch };
	for (const listener of listeners) listener();
}

export const getUi = (): Ui => ui;

/** Call `listener` after each change of the state. Returns the function that stops it. */
export function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => void listeners.delete(listener);
}

/** The current state; the component is drawn again whenever it changes. */
export function useUi(): Ui {
	const [, redraw] = useState(0);
	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	return ui;
}

// ---- theme & phone navigation -----------------------------------------------

export function setTheme(mode: ThemeMode): void {
	applyTheme(mode);
	try {
		localStorage.setItem(THEME_KEY, mode);
	} catch {
		// not remembered
	}
	update({ theme: mode });
}

export function cycleTheme(): void {
	const darkNow =
		ui.theme === "dark" ||
		(ui.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
	setTheme(darkNow ? "light" : "dark");
}

export function setPhonePage(phonePage: PhonePage): void {
	update({ phonePage });
}

export function setActiveKnob(activeKnob: ActiveKnobHud | null): void {
	update({ activeKnob });
}

// ---- messages ---------------------------------------------------------------

let toastTimer: number | undefined;

export function toast(text: string, kind: "ok" | "bad" = "ok"): void {
	clearTimeout(toastTimer);
	update({ toast: { text, kind } });
	toastTimer = window.setTimeout(() => update({ toast: null }), kind === "bad" ? 8000 : 4000);
}

export function dismissToast(): void {
	clearTimeout(toastTimer);
	update({ toast: null });
}

export const message = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** Resolves when the preset manager is not working with the amp. */
export function idle(): Promise<void> {
	return new Promise((resolve) => {
		const check = () => {
			if (ui.working) return;
			listeners.delete(check);
			resolve();
		};
		listeners.add(check);
		check();
	});
}

/** Run something that talks to the amp; a failure is shown, not thrown. */
export async function attempt(work: () => Promise<void>): Promise<void> {
	// One conversation with the amp at a time: wait for the preset manager to finish what it is doing.
	if (ui.working) await idle();
	try {
		await work();
	} catch (error) {
		toast(message(error), "bad");
	}
}

// ---- the amp's values ---------------------------------------------------------

export const isDeep = (key: Key): key is `${Section}/${string}` => key.includes("/");
export const split = (key: `${Section}/${string}`) => key.split("/") as [Section, string];

export function valueAt(snap: Snapshot, key: Key): Value | undefined {
	if (!isDeep(key)) return snap.state.tone[key];
	const [section, name] = split(key);
	return snap.state[section][name];
}

// While a knob is dragged, what the amp reports is left out, so that the knob does not jump under the
// hand. A drag ends with a send, and the amp's answer to that brings a fresh report.
let dragging = false;

// In-session parameter undo history (coalesces continuous knob drags into one step).
const MAX_UNDO = 50;
const undoStack: { key: Key; prev: Value }[] = [];
let dragOrigin: { key: Key; prev: Value } | null = null;

export function beginUndoGesture(key: Key): void {
	const prev = valueAt(ui.snap, key);
	if (prev !== undefined) dragOrigin = { key, prev };
}

export function commitUndoGesture(key: Key): void {
	if (dragOrigin && dragOrigin.key === key) {
		const now = valueAt(ui.snap, key);
		if (now !== undefined && now !== dragOrigin.prev) {
			undoStack.push(dragOrigin);
			if (undoStack.length > MAX_UNDO) undoStack.shift();
			update({ undoCount: undoStack.length });
		}
	}
	dragOrigin = null;
}

/** What the amp is busy with, in words, or null. The controls are locked meanwhile. */
export function busyLabel(now: Ui): string | null {
	return now.working ?? (now.reading ? "Reading…" : null);
}

export function clearUndo(): void {
	undoStack.length = 0;
	dragOrigin = null;
	if (ui.undoCount !== 0) update({ undoCount: 0 });
}

export function undoLast(): void {
	if (busyLabel(ui)) return;
	const item = undoStack.pop();
	if (!item) return;
	update({ undoCount: undoStack.length });
	setValue(item.key, item.prev, false, true);
	toast("Undid last change.");
}

// A change made here is shown at once, but the amp confirms it a moment later, and each confirmation
// carries the amp's state as of that change. So for a short while after a change, what the amp reports
// for that control is older than what is on screen, and the value set here wins.
const SETTLE_MS = 800;
const recent = new Map<Key, { value: Value; at: number }>();

/** Forget the changes made here a moment ago: what the amp reports wins again, at once. */
export function forgetRecent(): void {
	recent.clear();
}

function withRecent(snap: Snapshot): Snapshot {
	const now = Date.now();
	let state = snap.state;
	for (const [key, { value, at }] of recent) {
		if (now - at > SETTLE_MS) recent.delete(key);
		else state = withValue(state, key, value);
	}
	return state === snap.state ? snap : { ...snap, state };
}

function withValue(state: Snapshot["state"], key: Key, value: Value): Snapshot["state"] {
	if (isDeep(key)) {
		const [section, name] = split(key);
		return { ...state, [section]: { ...state[section], [name]: value as number | boolean } };
	}
	return { ...state, tone: { ...state.tone, [key]: value } };
}

device.subscribe((snap) => {
	// While the preset manager is loading or writing, the amp passes through sounds that are not the
	// one to show (the saved preset, then the draft on top). The screen waits for the end.
	if (!dragging && !ui.working) update({ snap: withRecent(snap) });
});

export function setDragging(on: boolean): void {
	dragging = on;
}

const pending = new Map<Key, Value>();
let sendTimer: number | undefined;

function flush(): void {
	sendTimer = undefined;
	for (const [key, value] of pending) {
		const sent = isDeep(key)
			? device.setSetting(...split(key), value as number | boolean)
			: device.setParam(key, value);
		sent.catch((error: unknown) => {
			toast(message(error), "bad");
			recent.delete(key);
			if (!dragging) update({ snap: withRecent(device.snapshot()) }); // show what the amp really has
		});
	}
	pending.clear();
}

/**
 * A change made by the user: shown at once and sent to the amp. With `live` (a knob being dragged) the
 * sends are spaced out, so that the amp gets the latest value and not every step on the way.
 */
export function setValue(key: Key, value: Value, live = false, skipUndo = false): void {
	// While the amp loads, reads or saves, a change here would be lost: the controls are locked.
	if (busyLabel(ui)) return;
	if (!live && !skipUndo && !dragOrigin) {
		const prev = valueAt(ui.snap, key);
		if (prev !== undefined && prev !== value) {
			undoStack.push({ key, prev });
			if (undoStack.length > MAX_UNDO) undoStack.shift();
		}
	}
	recent.set(key, { value, at: Date.now() });
	// another model has other settings: what was set on the old one no longer applies
	if (key === "fx1Model" || key === "fx2Model" || key === "amp") recent.clear();
	update({
		snap: { ...ui.snap, state: withValue(ui.snap.state, key, value) },
		undoCount: undoStack.length,
	});
	pending.set(key, value);
	if (live) {
		sendTimer ??= window.setTimeout(flush, 70);
	} else {
		clearTimeout(sendTimer);
		flush();
	}
}

// ---- what differs from the saved preset ------------------------------------------------

let savedOf: Sound | null = null;
let savedState: AmpState | null = null;

/** What the current preset has saved, in the units the panel shows. Null if it has no draft. */
function savedStateOf(now: Ui): AmpState | null {
	const ref = now.current;
	if (!ref) return null;
	const entry =
		ref.kind === "slot" ? now.bank[ref.index] : now.library.find((item) => item.id === ref.id)?.entry;
	if (!entry?.draft || !entry.saved) return null;
	if (savedOf !== entry.saved) {
		savedOf = entry.saved;
		savedState = stateOf(entry.saved);
	}
	return savedState;
}

/** A stored sound in the units the panel shows; null if it cannot be read. */
export function stateOf(sound: Sound): AmpState | null {
	try {
		const stored = toneToItems(sound.tone).items.map(
			([id, type, value]) => [id, type === ValueType.Bool ? value !== 0 : value] as const,
		);
		return absorb(emptyState(), new Map(stored));
	} catch {
		return null;
	}
}

/** The saved value of a control, when it differs from what shows now; undefined when it is the same. */
export function savedValue(now: Ui, key: Key): Value | undefined {
	const saved = savedStateOf(now);
	if (!saved) return undefined;
	const was = isDeep(key) ? saved[split(key)[0]][split(key)[1]] : saved.tone[key];
	const shows = valueAt(now.snap, key);
	return was !== undefined && shows !== undefined && was !== shows ? was : undefined;
}

/** One changed setting, as shown before saving or discarding: its name, the saved value, the new one. */
export interface Change {
	label: string;
	was: string;
	now: string;
}

/** Every control whose value differs from the saved preset, main controls first. */
export function changedKeys(now: Ui): Key[] {
	const saved = savedStateOf(now);
	if (!saved) return [];
	const keys: Key[] = Object.keys(saved.tone) as Key[];
	for (const section of ["amp", "fx1", "fx2", "global"] as const) {
		for (const name of Object.keys(saved[section])) keys.push(`${section}/${name}`);
	}
	return keys.filter((key) => savedValue(now, key) !== undefined);
}

// ---- the sidebar's width ------------------------------------------------------------------

export function setSideWidth(pixels: number, keep = false): void {
	const width = Math.round(Math.max(SIDE_WIDTH.min, Math.min(SIDE_WIDTH.max, pixels)));
	document.documentElement.style.setProperty("--side-w", `${width}px`);
	update({ sideWidth: width });
	if (!keep) return;
	try {
		localStorage.setItem(WIDTH_KEY, String(width));
	} catch {
		// not remembered
	}
}

// ---- connection and presets ----------------------------------------------------

export async function connectOrRead(id?: string): Promise<void> {
	await attempt(async () => {
		if (!device.connected) return device.connect(id);
		update({ reading: true });
		try {
			await device.read();
			toast("Settings read from the amp.");
		} finally {
			update({ reading: false });
		}
	});
}

/** Set FS1 assignment using the firmware 2.02 values mapped from the original editor. */
export async function setFootswitch1Assignment(value: number): Promise<void> {
	await attempt(async () => {
		await device.setFootswitch1Assignment(value);
		toast("FS1 assignment updated.");
	});
}

/** Set FS2 assignment using the firmware 2.02 values mapped from the original editor. */
export async function setFootswitch2Assignment(value: number): Promise<void> {
	await attempt(async () => {
		await device.setFootswitch2Assignment(value);
		toast("FS2 assignment updated.");
	});
}

/** Send one of the experimental FS1 MIDI positions. */
export async function sendFootswitch1Position(on: boolean): Promise<void> {
	await attempt(() => device.sendFootswitch1Position(on));
}

/** Let go of the amp, so that another editor (Catalyst Edit) can have it. */
export async function disconnect(): Promise<void> {
	clearUndo();
	await attempt(() => device.disconnect());
}

export function setSide(open: boolean): void {
	try {
		localStorage.setItem(SIDE_KEY, open ? "1" : "0");
	} catch {
		// not remembered, but it still opens and closes
	}
	update({ sideOpen: open });
}

/** Load a preset: 0 = Manual, 1-12 = 1A ... 6B. */
export async function recall(index: number, label: string): Promise<void> {
	if (isNarrow()) setSide(false); // on a narrow screen the sidebar covers the panel, so get out of the way
	clearUndo();
	await attempt(async () => {
		await device.recall(index);
		toast(`Recalled ${label}.`);
	});
}

export async function save(): Promise<void> {
	const dialog = ui.save;
	if (!dialog?.slot || dialog.busy) return;
	const slot = dialog.slot;
	update({ save: { ...dialog, busy: true } });
	try {
		await device.save(slot, dialog.name.trim());
		slotWritten(PRESET_SLOTS.indexOf(slot as (typeof PRESET_SLOTS)[number]));
		toast(`Saved to ${slot}.`);
		update({ save: null });
	} catch (error) {
		toast(message(error), "bad");
		update({ save: { ...dialog, busy: false } });
	}
}

/** Open a question. Nothing runs until the user confirms it. */
export function ask(question: Omit<AskState, "busy" | "done">): void {
	update({ ask: { ...question, busy: false, done: 0 } });
}

export async function confirmAsk(step: "first" | "action" = "action"): Promise<void> {
	const question = ui.ask;
	if (!question || question.busy) return;
	const run = step === "first" ? question.first?.run : question.run;
	if (!run) return;
	update({ ask: { ...question, busy: true, done: 0, step } });
	await attempt(() =>
		run((done) => {
			if (ui.ask) update({ ask: { ...ui.ask, done } });
		}),
	);
	// After a step done first, the question stays open, so that the action itself can follow.
	const stays = step === "first" && !question.first?.ends;
	update({ ask: stays ? { ...question, busy: false, done: 0 } : null });
}

/** A warning when the connected amp is not the model and firmware this panel was tested on; else null. */
export function untested(snap: Snapshot): string | null {
	const info = snap.info;
	if (!info || info.tested) return null;
	const tested = `${TESTED.models.join(" and the ")} with firmware ${TESTED.firmware}`;
	const firmware = info.firmware ?? "of an unknown version";
	if (!info.model) return `This amp did not say which Catalyst it is. Cata was tested only on the ${tested}.`;
	if (!TESTED.models.some((model) => model === info.name)) {
		const other = info.firmware === TESTED.firmware ? "" : ` with firmware ${firmware}`;
		return `This is a ${info.name}${other}. Cata was tested only on the ${tested}.`;
	}
	return `This amp has firmware ${firmware}. Cata was tested only on the ${tested}.`;
}

// The amps plugged in, kept up to date, so that the start sheet can name each one and say what firmware
// it has. Each is asked once, and only while nothing is connected: asking talks to the amp.
const asked = new Set<string>();
function askAmps(amps: FoundAmp[] | null): void {
	const here = new Set(amps?.map((amp) => amp.id));
	for (const id of [...asked]) if (!here.has(id)) asked.delete(id); // unplugged: ask again next time
	if (!amps || device.connected || ui.snap.midi.state === "connecting") return;
	if (demo) {
		// The demo connects at once (main.tsx). Asking at the same time would mix the two conversations,
		// and the simulated amp always says the same: the tested model and firmware.
		const info: AmpInfo = {
			name: TESTED.models[0],
			model: true,
			firmware: TESTED.firmware,
			tested: true,
		};
		update({ ampInfo: Object.fromEntries(amps.map((amp) => [amp.id, info])) });
		return;
	}
	for (const amp of amps) {
		if (asked.has(amp.id)) continue;
		asked.add(amp.id);
		update({ ampInfo: { ...ui.ampInfo, [amp.id]: undefined } });
		void probeAmp(amp.id).then((info) => update({ ampInfo: { ...ui.ampInfo, [amp.id]: info } }));
	}
}
if (!remote) {
	void watchAmps((amps) => {
		update({ amps });
		askAmps(amps);
	});
}
