// The computer's side of pairing: it has the amp and shows a code; the phone that scans it (or types its
// six digits) is in. From then on the computer does on the amp what the phone asks, and tells the phone
// everything the amp reports.

import { useEffect, useState } from "preact/hooks";
import { PAIRING_KEYS, simulated } from "../demo.ts";
import { device, remote } from "../device.ts";
import { celebrate } from "../ui/celebrate.ts";
import { forRemote, sharedPresets } from "../ui/manager.ts";
import { idle, subscribe } from "../ui/store.ts";
import {
	deviceName,
	gathered,
	inviteNear,
	listNear,
	type Message,
	type NearDevice,
	newConnection,
	opened,
	pairUrl,
	post,
	signal,
	Wire,
} from "./link.ts";

export type HostState =
	| { kind: "off" }
	| { kind: "starting" }
	| { kind: "waiting"; code: string; url: string }
	| { kind: "connecting"; name: string }
	| { kind: "paired"; name: string }
	| { kind: "lost"; name: string }
	| { kind: "error"; message: string };

let state: HostState = { kind: "off" };
let dialog = false;
const listeners = new Set<() => void>();

function set(next: HostState, show?: boolean): void {
	state = next;
	if (show !== undefined) dialog = show;
	for (const listener of listeners) listener();
}

/** A device nearby as the dialog shows it: what the server says, and what this device last saw. */
export interface NearRow extends NearDevice {
	/** The Pair click is on its way. */
	sending: boolean;
	/** Why the last invite did not go, or null. */
	problem: string | null;
}

let near: NearRow[] = [];
const problems = new Map<string, string>();
let sending: string | null = null;

/** What pairing is doing, and whether its dialog is open; the component is drawn again on every change. */
export function usePairHost(): { state: HostState; dialog: boolean; near: NearRow[] } {
	const [, redraw] = useState(0);
	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	return { state, dialog, near };
}

export const showPairDialog = (show: boolean) => set(state, show);

// Each start of pairing gets a number; work from an older one stops when it sees a newer one.
let session = 0;
let room: { id: string; code: string | null; key: string } | null = null;
let pc: RTCPeerConnection | null = null;
let channel: RTCDataChannel | null = null;
let answer: string | null = null;
let wire: Wire | null = null;
let stopPushing: (() => void) | null = null;
let peer = "";
/** Known to the computer and the paired phone only: the phone uses it to come back after a drop. */
let rejoin: string | null = null;
/** The key of the last room under `rejoin`: the server replaces a room that is still open only with it. */
let rejoinKey: string | null = null;

const failure = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function openRoom(
	id?: string,
	key?: string,
): Promise<{ id: string; code: string | null; key: string }> {
	const res = await post("/pair", id ? { id, key } : {});
	if (res.status === 429)
		throw new Error("Too many remote codes from this network. Try again in a few minutes.");
	if (res.status !== 200 || !res.body) throw new Error("The server did not reply. Try again.");
	const { body } = res;
	return {
		id: String(body.id),
		code: typeof body.code === "string" ? body.code : null,
		key: String(body.key),
	};
}

// ---- devices nearby: listed while the code is on screen, and invited with one click ----------------

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function showNear(devices: NearDevice[]): void {
	for (const id of problems.keys()) if (!devices.some((d) => d.id === id)) problems.delete(id);
	near = devices.map((d) => ({ ...d, sending: d.id === sending, problem: problems.get(d.id) ?? null }));
	set(state);
}

/** While this pairing waits with its room open: ask the server every 2 s which devices are nearby. */
async function watchNear(my: number): Promise<void> {
	while (my === session && state.kind === "waiting") {
		const current = room;
		if (!current) break;
		const devices = await listNear(current.id, current.key);
		if (my !== session || state.kind !== "waiting") break;
		showNear(devices);
		await pause(2000);
	}
	problems.clear();
	sending = null;
	near = [];
	set(state);
}

/** What the invited device sees as the name of this one, for example "Catalyst 60 · Mac". */
function hostLabel(): string {
	const amp = device.snapshot().info?.name ?? "Cata";
	return `${amp} · ${deviceName()}`;
}

/** Ask a device nearby to be the remote. Its user answers on that device. */
export async function inviteNearby(to: string): Promise<void> {
	const current = room;
	if (!current || state.kind !== "waiting" || sending) return;
	sending = to;
	problems.delete(to);
	showNear(near);
	const status = await inviteNear(current.id, current.key, to, hostLabel());
	sending = null;
	if (status === 204) {
		near = near.map((d) => (d.id === to ? { ...d, state: "invited" as const } : d));
	} else {
		problems.set(
			to,
			status === 409
				? "This device has a question from a different main device."
				: status === 429
					? "Too many invites. Use the code."
					: "This device is not there any longer.",
		);
	}
	showNear(near);
}

async function closeRoom(): Promise<void> {
	const old = room;
	room = null;
	if (old) await fetch(`/pair/${old.id}?key=${old.key}`, { method: "DELETE" }).catch(() => undefined);
}

// ---- what this device asks the remote: its library, for a sync ----

let nextAsk = 1;
const asking = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();

/** Ask the connected remote to do something. Rejects if no remote is connected, or with its error. */
export function askRemote<T>(action: string, args: unknown[]): Promise<T> {
	const to = wire;
	if (state.kind !== "paired" || !to) return Promise.reject(new Error("No remote is connected."));
	const id = nextAsk++;
	return new Promise<T>((resolve, reject) => {
		asking.set(id, { resolve: resolve as (value: unknown) => void, reject });
		to.send({ t: "ask", id, m: action, a: args });
	});
}

function closePeer(): void {
	for (const pending of asking.values()) pending.reject(new Error("Lost the connection to the remote."));
	asking.clear();
	stopPushing?.();
	stopPushing = null;
	wire = null;
	if (channel) channel.onclose = null;
	channel = null;
	pc?.close();
	pc = null;
	answer = null;
}

/** Wait for a phone's offer in the open room. Null if this pairing was stopped meanwhile. */
async function waitOffer(my: number): Promise<{ sdp: string; name: string } | null> {
	const current = room;
	if (!current) return null;
	const res = await signal(`/pair/${current.id}/offer?key=${current.key}`, { wait: () => my === session });
	if (my !== session) return null;
	if (res.status === 404) throw Object.assign(new Error("The code expired. Start again."), { expired: true });
	if (res.status !== 200) throw new Error("The server did not reply. Try again.");
	const offer = JSON.parse(String(res.body?.message)) as { sdp?: unknown; name?: unknown };
	if (typeof offer.sdp !== "string") throw new Error("The remote sent a message that is not correct.");
	return { sdp: offer.sdp, name: typeof offer.name === "string" ? offer.name.slice(0, 40) : "A device" };
}

async function prepareAnswer(sdp: string): Promise<void> {
	const connection = newConnection();
	pc = connection;
	connection.ondatachannel = (event) => {
		channel = event.channel;
	};
	await connection.setRemoteDescription({ type: "offer", sdp });
	await connection.setLocalDescription();
	await gathered(connection);
	answer = connection.localDescription?.sdp ?? null;
}

/** Send the answer and wait for the phone to connect. */
async function connect(my: number, again = false): Promise<void> {
	const current = room;
	if (!current || !pc || !answer) throw new Error("Nothing to connect to.");
	const res = await post(`/pair/${current.id}/answer`, { key: current.key, message: answer });
	if (res.status !== 204) throw new Error("The server did not reply. Try again.");
	room = null; // the server closes the room once the phone has the answer
	const connection = pc;
	await opened(connection, () => channel);
	if (my !== session || !channel) return;
	serve(channel);
	set({ kind: "paired", name: peer }, false);
	if (again) celebrate("Reconnected", peer, true);
	else celebrate("Remote connected", `${peer} now controls the amp through this page.`);
}

/** Show a new code and wait for a phone. */
export async function startPairing(): Promise<void> {
	const my = ++session;
	closePeer();
	await closeRoom();
	forget();
	set({ kind: "starting" }, true);
	try {
		room = await openRoom();
		if (my !== session) return void closeRoom();
		set({ kind: "waiting", code: room.code ?? "", url: pairUrl(room.id) });
		void watchNear(my);
		const offer = await waitOffer(my);
		if (!offer) return;
		peer = offer.name;
		set({ kind: "connecting", name: peer });
		await prepareAnswer(offer.sdp);
		if (my !== session) return;
		await connect(my);
	} catch (error) {
		if (my !== session) return;
		closePeer();
		set({ kind: "error", message: failure(error) });
	}
}

/** Stop pairing, or end it: the phone is told, and it can no longer come back without a new code. */
export async function stopPairing(): Promise<void> {
	session++;
	wire?.send({ t: "bye" });
	closePeer();
	forget();
	await closeRoom();
	set({ kind: "off" }, false);
}

// ---- once paired: what the phone may ask for, and what it is told ----------------------------------

type Call = (args: unknown[], progress: (done: number) => void) => Promise<unknown>;

const CALLS: Record<string, Call> = {
	setParam: (a) => device.setParam(a[0] as never, a[1] as never),
	setSetting: (a) => device.setSetting(a[0] as never, String(a[1]), a[2] as never),
	setFootswitch1Assignment: (a) => device.setFootswitch1Assignment(Number(a[0])),
	setFootswitch2Assignment: (a) => device.setFootswitch2Assignment(Number(a[0])),
	sendFootswitch1Position: (a) => device.sendFootswitch1Position(Boolean(a[0])),
	recall: (a) => device.recall(Number(a[0])),
	readSound: () => device.readSound(),
	loadSound: (a) => device.loadSound(a[0] as never),
	writeSlot: (a) => device.writeSlot(Number(a[0]), a[1] as never),
	checkPreset: () => device.checkPreset(),
	read: () => device.read(),
	save: (a) => device.save(String(a[0]), typeof a[1] === "string" ? a[1] : undefined),
	exportPreset: () => device.exportPreset(),
	exportSet: (_a, progress) => device.exportSet(progress),
	importSet: (a, progress) => device.importSet(String(a[0]), progress),
	importFile: (a) => device.importFile(String(a[0])),
	importSound: (a) => device.importSound(a[0]),
};

async function answerCall(to: Wire, message: Message): Promise<void> {
	const id = message.id;
	const call = CALLS[String(message.m)];
	const name = String(message.m);
	try {
		// The libraries can sync without the amp.
		if (!device.connected && !name.startsWith("presets.library"))
			throw new Error("The main device is not connected to the amp.");
		const args = Array.isArray(message.a) ? message.a : [];
		const progress = (done: number) => to.send({ t: "progress", id, done });
		let value: unknown;
		if (name.startsWith("presets.")) {
			// The preset manager of this device does it, so that the twelve presets have one owner.
			value = await forRemote(name.slice("presets.".length), args, progress);
		} else {
			if (!call) throw new Error(`The main device cannot do “${name}”.`);
			// One conversation with the amp at a time: a knob of the remote waits for a save here to end.
			await idle();
			value = await call(args, progress);
		}
		to.send({ t: "res", id, ok: true, value: value ?? null });
	} catch (error) {
		to.send({ t: "res", id, ok: false, error: failure(error) });
	}
}

function currentSoundOrNull(): unknown {
	try {
		return device.currentSound();
	} catch {
		return null;
	}
}

function serve(open: RTCDataChannel): void {
	const to = new Wire(open);
	wire = to;
	rejoin ??= [...crypto.getRandomValues(new Uint8Array(16))]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
	keep();
	to.send({ t: "rejoin", code: rejoin });
	// Everything the amp reports goes to the phone, at most every 40 ms.
	let timer: number | undefined;
	const push = () => {
		timer = undefined;
		to.send({ t: "snap", snap: device.snapshot(), sound: currentSoundOrNull() });
	};
	const unsubscribe = device.subscribe(() => {
		timer ??= window.setTimeout(push, 40);
	});
	// The twelve presets as this device keeps them: after each change, at most every 40 ms.
	let presetsTimer: number | undefined;
	let sent = "";
	const pushPresets = () => {
		presetsTimer = undefined;
		const presets = sharedPresets();
		const text = JSON.stringify(presets);
		if (text === sent) return;
		sent = text;
		to.send({ t: "presets", presets });
	};
	pushPresets();
	const unsubscribePresets = subscribe(() => {
		presetsTimer ??= window.setTimeout(pushPresets, 40);
	});
	stopPushing = () => {
		unsubscribe();
		unsubscribePresets();
		clearTimeout(timer);
		clearTimeout(presetsTimer);
	};
	to.onMessage = (message) => {
		if (message.t === "call") void answerCall(to, message);
		else if (message.t === "answer") {
			const pending = asking.get(Number(message.id));
			if (!pending) return;
			asking.delete(Number(message.id));
			if (message.ok) pending.resolve(message.value);
			else pending.reject(new Error(String(message.error)));
		} else if (message.t === "bye") {
			session++;
			closePeer();
			forget();
			set({ kind: "off" }, false);
		}
	};
	open.onclose = () => {
		if (wire === to) void waitForReturn();
	};
}

/** The connection dropped: keep a room open under the shared code, and let the phone back in at once. */
async function waitForReturn(): Promise<void> {
	const my = ++session;
	closePeer();
	set({ kind: "lost", name: peer });
	while (my === session && rejoin) {
		try {
			room = await openRoom(rejoin, rejoinKey ?? undefined);
			rejoinKey = room.key;
			keep();
			const offer = await waitOffer(my);
			if (!offer) return;
			await prepareAnswer(offer.sdp);
			await connect(my, true);
			return;
		} catch (error) {
			closePeer();
			if (my !== session) return;
			// An expired room is opened again at once; anything else is tried again a little later.
			if (!(error as { expired?: boolean }).expired) await new Promise((r) => setTimeout(r, 5000));
		}
	}
}

// ---- across a reload of this tab -------------------------------------------------------------------
// The pairing is kept for this tab: after a reload, the phone gets back in on its own. Closing the tab
// ends it; the phone then hears nothing back and says so.

// The demo keeps its own pairing: a phone paired with the simulated amp must never control a real one.
// openDemo() also forgets both when the page goes into or out of the demo.
const KEEP_KEY = simulated ? PAIRING_KEYS.simulated : PAIRING_KEYS.real;

function keep(): void {
	try {
		if (rejoin) sessionStorage.setItem(KEEP_KEY, JSON.stringify({ rejoin, key: rejoinKey, peer }));
	} catch {
		// then a reload ends the pairing
	}
}

function forget(): void {
	rejoin = null;
	rejoinKey = null;
	try {
		sessionStorage.removeItem(KEEP_KEY);
	} catch {
		// nothing kept
	}
}

if (!remote) {
	try {
		const kept = JSON.parse(sessionStorage.getItem(KEEP_KEY) ?? "null") as {
			rejoin?: unknown;
			key?: unknown;
			peer?: unknown;
		} | null;
		if (kept && typeof kept.rejoin === "string") {
			rejoin = kept.rejoin;
			rejoinKey = typeof kept.key === "string" ? kept.key : null;
			peer = typeof kept.peer === "string" ? kept.peer : "A device";
			void waitForReturn();
		}
	} catch {
		// nothing kept
	}
}
