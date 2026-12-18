// The phone's side of pairing: an amp that is really on the paired computer. It offers the same members
// as the amp in this tab (device.ts), so that the whole panel works the same; every call goes to the
// computer, and everything the amp reports comes back from it.

import { readSet, type Sound, toneToItems } from "cata-core";
import type { DeviceApi, Section, Snapshot, SoundFile } from "../device.ts";
import { celebrate } from "../ui/celebrate.ts";
import {
	deviceName,
	gathered,
	type Message,
	newConnection,
	opened,
	post,
	type SharedPresets,
	signal,
	Wire,
} from "./link.ts";

const REJOIN_KEY = "cata-pair-rejoin";

export type LinkState =
	| { kind: "joining" }
	| { kind: "connecting" }
	| { kind: "reconnecting" }
	| { kind: "open" }
	| { kind: "lost"; message: string }
	/** `retry`: trying again may work. Otherwise only a new code from the computer will. */
	| { kind: "failed"; message: string; retry: boolean };

/** A failure, and whether trying again with the same code may work. */
class JoinError extends Error {
	readonly retry: boolean;
	constructor(message: string, retry: boolean) {
		super(message);
		this.retry = retry;
	}
}

/** How long a dropped phone keeps trying to get back in: the computer's tab may be reloading. */
const RECONNECT_TRIES = 20;
const RECONNECT_GAP_MS = 1500;

function remembered(): string | null {
	try {
		return sessionStorage.getItem(REJOIN_KEY);
	} catch {
		return null;
	}
}

function remember(code: string | null): void {
	try {
		if (code) sessionStorage.setItem(REJOIN_KEY, code);
		else sessionStorage.removeItem(REJOIN_KEY);
	} catch {
		// then a reload needs a new code
	}
}

/** A pairing code from a link: the long id in the QR code, or the six digits a person types. */
export const PAIR_LINK = /^#pair=(\d{6}|[0-9a-f]{32})$/;

/** Is this tab a paired phone? A code from the link (#pair=...), or a pairing kept across a reload. */
export function pairingToJoin(): string | null {
	const code = PAIR_LINK.exec(location.hash)?.[1];
	if (code) {
		remember(null);
		return code;
	}
	return remembered();
}

const EMPTY: Snapshot = {
	state: { tone: {}, amp: {}, global: {}, fx1: {}, fx2: {} },
	presetName: null,
	presetNames: [],
	presetIndex: null,
	info: null,
	systemSettings: { setting22: null, setting23: null, setting24: null },
	midi: { port: null, state: "connecting" },
};

type Pending = {
	resolve: (value: unknown) => void;
	reject: (error: Error) => void;
	progress?: (done: number) => void;
};

export class RemoteDevice implements DeviceApi {
	#code: string;
	#link: LinkState = { kind: "joining" };
	#host: Snapshot | null = null;
	#sound: Sound | null = null;
	#pc: RTCPeerConnection | null = null;
	#wire: Wire | null = null;
	#next = 1;
	readonly #calls = new Map<number, Pending>();
	readonly #listeners = new Set<(snapshot: Snapshot) => void>();
	#presets: SharedPresets | null = null;
	#answer: ((action: string, args: unknown[]) => Promise<unknown>) | null = null;
	readonly #presetListeners = new Set<(presets: SharedPresets) => void>();

	constructor(code: string) {
		this.#code = code;
		void this.#join();
	}

	/** Where the connection to the computer stands. */
	get link(): LinkState {
		return this.#link;
	}

	get connected(): boolean {
		return this.#link.kind === "open" && this.#host?.midi.state === "connected";
	}

	subscribe(listener: (snapshot: Snapshot) => void): () => void {
		this.#listeners.add(listener);
		listener(this.snapshot());
		return () => this.#listeners.delete(listener);
	}

	snapshot(): Snapshot {
		const host = this.#host ?? EMPTY;
		const link = this.#link;
		if (link.kind === "open") {
			const { midi } = host;
			return {
				...host,
				midi:
					midi.state === "connected"
						? { ...midi, port: `${midi.port ?? "The amp"} on the main device` }
						: { port: null, state: "idle", message: "The main device is not connected to the amp." },
			};
		}
		const message =
			link.kind === "lost" || link.kind === "failed"
				? link.message
				: link.kind === "reconnecting"
					? "Reconnecting to the main device…"
					: "Connecting to the main device…";
		return {
			...host,
			info: null,
			midi: {
				port: null,
				state: link.kind === "lost" || link.kind === "failed" ? "lost" : "connecting",
				message,
			},
		};
	}

	/** Connect to the computer again, after the connection dropped or failed. */
	async connect(): Promise<void> {
		if (this.#link.kind === "lost" || this.#link.kind === "failed") await this.#join();
	}

	/** Pair with a new code from the computer: scanned (a new #pair= link) or typed. */
	pairWith(code: string): void {
		remember(null);
		this.#code = code;
		void this.#join();
	}

	/** End the pairing: this tab becomes a panel of its own again. */
	async disconnect(): Promise<void> {
		this.#wire?.send({ t: "bye" });
		this.#close();
		remember(null);
		location.replace(location.pathname + location.search);
	}

	setParam(name: Parameters<DeviceApi["setParam"]>[0], value: number | boolean | string): Promise<void> {
		return this.#call("setParam", [name, value]);
	}
	setSetting(where: Section, name: string, value: number | boolean): Promise<void> {
		return this.#call("setSetting", [where, name, value]);
	}
	setFootswitch1Assignment(value: number): Promise<void> {
		return this.#call("setFootswitch1Assignment", [value]);
	}
	setFootswitch2Assignment(value: number): Promise<void> {
		return this.#call("setFootswitch2Assignment", [value]);
	}
	sendFootswitch1Position(on: boolean): Promise<void> {
		return this.#call("sendFootswitch1Position", [on]);
	}
	recall(index: number): Promise<void> {
		return this.#call("recall", [index]);
	}
	currentSound(): Sound {
		if (!this.#sound) throw new Error("The sound is not read yet.");
		return this.#sound;
	}
	readSound(): Promise<Sound> {
		return this.#call("readSound", []);
	}
	loadSound(sound: Sound): Promise<number> {
		return this.#call("loadSound", [sound]);
	}
	writeSlot(index: number, sound: Sound): Promise<number> {
		return this.#call("writeSlot", [index, sound]);
	}
	checkPreset(): Promise<void> {
		return this.#call("checkPreset", []);
	}
	read(): Promise<void> {
		return this.#call("read", []);
	}
	save(slot: string, name?: string): Promise<void> {
		return this.#call("save", [slot, name ?? null]);
	}
	exportPreset(): Promise<{ name: string; text: string }> {
		return this.#call("exportPreset", []);
	}
	exportSet(onProgress?: (done: number) => void): Promise<string> {
		return this.#call("exportSet", [], onProgress);
	}
	async setNames(text: string): Promise<string[]> {
		const set = await readSet(text);
		for (const preset of set.presets) toneToItems(preset.tone); // refuse a set the amp could not take
		return set.presets.map((preset) => preset.name);
	}
	importSet(text: string, onProgress?: (done: number) => void): Promise<string[]> {
		return this.#call("importSet", [text], onProgress);
	}
	importFile(text: string): Promise<string[]> {
		return this.#call("importFile", [text]);
	}
	exportSound(): SoundFile {
		if (!this.connected || !this.#host) throw new Error("Not connected to the amp.");
		const { state, presetName } = this.#host;
		return {
			format: "cata-sound",
			version: 1,
			name: presetName ?? "",
			tone: { ...state.tone },
			amp: { ...state.amp },
			fx1: { ...state.fx1 },
			fx2: { ...state.fx2 },
			global: { ...state.global },
		};
	}
	importSound(file: unknown): Promise<string[]> {
		return this.#call("importSound", [file]);
	}

	/** What this remote does when the main device asks something of it (its library, for a sync). */
	answerMain(handler: (action: string, args: unknown[]) => Promise<unknown>): void {
		this.#answer = handler;
	}

	async #answerAsk(message: Message): Promise<void> {
		const wire = this.#wire;
		const id = message.id;
		try {
			if (!this.#answer) throw new Error("The remote cannot do that.");
			const value = await this.#answer(String(message.m), Array.isArray(message.a) ? message.a : []);
			wire?.send({ t: "answer", id, ok: true, value: value ?? null });
		} catch (error) {
			wire?.send({
				t: "answer",
				id,
				ok: false,
				error: error instanceof Error ? error.message : String(error),
			});
		}
	}

	// ---- the twelve presets: the main device keeps them ----

	/** Call `listener` with the main device's presets now (if known) and after each change. */
	onPresets(listener: (presets: SharedPresets) => void): () => void {
		this.#presetListeners.add(listener);
		if (this.#presets) listener(this.#presets);
		return () => this.#presetListeners.delete(listener);
	}

	/**
	 * Ask the preset manager of the main device to do something with the twelve presets. Resolves with
	 * its result and the messages it has for the user; rejects with its error.
	 */
	presets<T>(
		action: string,
		args: unknown[],
		progress?: (done: number) => void,
	): Promise<{ value: T; messages: string[] }> {
		return this.#call(`presets.${action}`, args, progress);
	}

	// ---- the connection ----

	#call<T>(m: string, a: unknown[], progress?: (done: number) => void): Promise<T> {
		const wire = this.#wire;
		if (this.#link.kind !== "open" || !wire)
			return Promise.reject(new Error("Not connected to the main device."));
		const id = this.#next++;
		return new Promise<T>((resolve, reject) => {
			this.#calls.set(id, {
				resolve: resolve as (value: unknown) => void,
				reject,
				...(progress ? { progress } : {}),
			});
			wire.send({ t: "call", id, m, a });
		});
	}

	#setLink(link: LinkState): void {
		this.#link = link;
		this.#emit();
	}

	#emit(): void {
		const snapshot = this.snapshot();
		for (const listener of this.#listeners) listener(snapshot);
	}

	#close(): void {
		const wire = this.#wire;
		this.#wire = null;
		if (wire) wire.onMessage = () => undefined;
		this.#pc?.close();
		this.#pc = null;
		for (const pending of this.#calls.values())
			pending.reject(new Error("Lost the connection to the main device."));
		this.#calls.clear();
	}

	async #join(): Promise<void> {
		this.#close();
		const rejoin = remembered();
		const code = rejoin ?? this.#code;
		if (!code) {
			this.#setLink({
				kind: "failed",
				message: "Get a new code from the main device, then connect again.",
				retry: false,
			});
			return;
		}
		if (typeof RTCPeerConnection === "undefined") {
			this.#setLink({
				kind: "failed",
				message: "This browser cannot be a remote: it has no WebRTC. Open the link in a modern browser.",
				retry: false,
			});
			return;
		}
		const pc = newConnection();
		this.#pc = pc;
		const channel = pc.createDataChannel("cata", { ordered: true });
		// Listen from the start: the computer speaks as soon as the channel opens.
		const wire = new Wire(channel);
		wire.onMessage = (m) => {
			if (this.#pc === pc) this.#receive(m);
		};
		this.#setLink(rejoin ? { kind: "reconnecting" } : { kind: "joining" });
		try {
			await pc.setLocalDescription();
			await gathered(pc);
			const sdp = pc.localDescription?.sdp ?? "";
			const message = JSON.stringify({ sdp, name: deviceName() });
			// After a drop the computer may need a moment to open the room again.
			let res = await post(`/pair/${code}/offer`, { message }).catch(() => ({ status: 0, body: null }));
			for (
				let tries = 0;
				rejoin && res.status !== 204 && res.status !== 409 && tries < RECONNECT_TRIES;
				tries++
			) {
				await new Promise((r) => setTimeout(r, RECONNECT_GAP_MS));
				if (this.#pc !== pc) return;
				res = await post(`/pair/${code}/offer`, { message }).catch(() => ({ status: 0, body: null }));
			}
			if (res.status === 404) {
				if (rejoin) remember(null);
				this.#code = "";
				throw new JoinError(
					rejoin
						? "The main device stopped waiting for this remote. Its Cata tab is closed, or it stopped the remote."
						: "This code has expired or was already used.",
					false,
				);
			}
			if (res.status === 409) {
				this.#code = "";
				throw new JoinError("Another device is already using this code.", false);
			}
			if (res.status === 429) {
				throw new JoinError("Too many wrong codes. Wait 10 minutes, or scan the code.", false);
			}
			if (res.status === 0) throw new JoinError("Cannot reach the server. Is this device online?", true);
			if (res.status !== 204) throw new JoinError("The server did not reply.", true);
			this.#setLink(rejoin ? { kind: "reconnecting" } : { kind: "connecting" });

			const reply = await signal(`/pair/${code}/answer`, { wait: () => this.#pc === pc });
			if (this.#pc !== pc) return;
			if (reply.status !== 200) {
				this.#code = "";
				throw new JoinError("The main device stopped before this remote connected.", false);
			}
			this.#setLink({ kind: "connecting" });
			await pc.setRemoteDescription({ type: "answer", sdp: String(reply.body?.message) });
			await opened(pc, () => channel);
			if (this.#pc !== pc) return;

			this.#wire = wire;
			channel.onclose = () => {
				if (this.#wire !== wire) return;
				this.#close();
				this.#setLink({ kind: "lost", message: "Lost the connection to the main device." });
				// Try to get back in at once; the computer keeps the door open while its tab is open.
				if (remembered()) void this.#join();
			};
			// The code is used up: from now on a reload or a drop comes back with the shared one instead.
			this.#code = "";
			if (location.hash) history.replaceState(null, "", location.pathname + location.search);
			this.#setLink({ kind: "open" });
			if (rejoin) celebrate("Reconnected", "", true);
			else celebrate("Remote connected", "This device now controls the amp on the main device.");
		} catch (error) {
			if (this.#pc !== pc) return;
			this.#close();
			const retry = error instanceof JoinError ? error.retry : remembered() !== null || this.#code !== "";
			this.#setLink({
				kind: "failed",
				message: error instanceof Error ? error.message : String(error),
				retry,
			});
		}
	}

	#receive(message: Message): void {
		switch (message.t) {
			case "snap":
				this.#host = message.snap as Snapshot;
				this.#sound = (message.sound as Sound | null) ?? null;
				this.#emit();
				break;
			case "presets":
				this.#presets = message.presets as SharedPresets;
				for (const listener of this.#presetListeners) listener(this.#presets);
				break;
			case "ask":
				void this.#answerAsk(message);
				break;
			case "rejoin":
				if (typeof message.code === "string") remember(message.code);
				break;
			case "progress":
				this.#calls.get(Number(message.id))?.progress?.(Number(message.done));
				break;
			case "res": {
				const pending = this.#calls.get(Number(message.id));
				if (!pending) break;
				this.#calls.delete(Number(message.id));
				if (message.ok) pending.resolve(message.value);
				else pending.reject(new Error(String(message.error)));
				break;
			}
			case "bye":
				this.#close();
				remember(null);
				this.#setLink({ kind: "failed", message: "The main device stopped the remote.", retry: false });
				break;
		}
	}
}
