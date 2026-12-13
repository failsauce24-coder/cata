// The direct connection between the main device and a remote: WebRTC, with no relay and no STUN
// server, so that it only ever connects across the local network. The server passes one offer and one
// answer (server/signal.ts); from then on everything goes over a data channel between the two browsers.

import type { Entry } from "cata-core";

/** A message over the link. Large ones are cut into pieces and put together again on the other side. */
export type Message = { t: string } & Record<string, unknown>;

/**
 * The twelve presets as the main device keeps them, sent to the remote after each change. The main
 * device owns the drafts and the saved copies of the slots, so that both devices show the same ones.
 * `current` is the preset that the amp plays. A library preset of the remote has its id; a library
 * preset of the main device is only "main", because the remote does not have it.
 */
export interface SharedPresets {
	bank: Entry[];
	current:
		| { kind: "slot"; index: number }
		| { kind: "library"; owner: "main" }
		| { kind: "library"; owner: "remote"; id: string }
		| null;
	/** What the main device is doing with the amp, in words; null when it is idle. */
	working: string | null;
}

const PIECE = 16_000;
const MORE = "\u0001";
const LAST = "\u0002";

/** A data channel that carries whole messages, however long. */
export class Wire {
	readonly #channel: RTCDataChannel;
	#parts: string[] = [];
	onMessage: (message: Message) => void = () => undefined;

	constructor(channel: RTCDataChannel) {
		this.#channel = channel;
		channel.onmessage = (event) => {
			const data = String(event.data);
			if (data.startsWith(MORE)) {
				this.#parts.push(data.slice(1));
				return;
			}
			const text = data.startsWith(LAST) ? this.#parts.join("") + data.slice(1) : data;
			this.#parts = [];
			try {
				const message = JSON.parse(text) as Message;
				if (message && typeof message.t === "string") this.onMessage(message);
			} catch {
				// not one of ours
			}
		};
	}

	get open(): boolean {
		return this.#channel.readyState === "open";
	}

	send(message: Message): void {
		if (!this.open) return;
		const text = JSON.stringify(message);
		if (text.length <= PIECE) {
			this.#channel.send(text);
			return;
		}
		for (let i = 0; i < text.length; i += PIECE) {
			const last = i + PIECE >= text.length;
			this.#channel.send((last ? LAST : MORE) + text.slice(i, i + PIECE));
		}
	}
}

/** A new connection that may only use addresses on this network. */
export const newConnection = () => new RTCPeerConnection({ iceServers: [] });

/** Wait until the browser has found its local addresses, so that one message carries them all. */
export function gathered(pc: RTCPeerConnection, ms = 4000): Promise<void> {
	if (pc.iceGatheringState === "complete") return Promise.resolve();
	return new Promise((resolve) => {
		const done = () => {
			clearTimeout(timer);
			pc.removeEventListener("icegatheringstatechange", check);
			resolve();
		};
		const check = () => {
			if (pc.iceGatheringState === "complete") done();
		};
		const timer = setTimeout(done, ms);
		pc.addEventListener("icegatheringstatechange", check);
	});
}

/** Resolve when the channel opens; reject after `ms` or if the connection fails first. */
export function opened(
	pc: RTCPeerConnection,
	channel: () => RTCDataChannel | null,
	ms = 20_000,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const fail = () => {
			cleanup();
			reject(
				new Error(
					"Cannot reach the other device. Both must be on the same Wi-Fi. Turn off any VPN, or exclude the browser from it (split tunnelling).",
				),
			);
		};
		const check = () => {
			if (channel()?.readyState === "open") {
				cleanup();
				resolve();
			} else if (pc.connectionState === "failed" || pc.connectionState === "closed") fail();
		};
		const timer = setTimeout(fail, ms);
		const poll = setInterval(check, 100);
		const cleanup = () => {
			clearTimeout(timer);
			clearInterval(poll);
			pc.removeEventListener("connectionstatechange", check);
		};
		pc.addEventListener("connectionstatechange", check);
		check();
	});
}

/** A short name for this device, shown on the computer once it is paired or found nearby. */
export function deviceName(): string {
	const ua = navigator.userAgent;
	if (/iPhone/.test(ua)) return "iPhone";
	if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
	if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
	if (/CrOS/.test(ua)) return "Chromebook";
	if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
	if (/Windows/.test(ua)) return "Windows computer";
	if (/Linux/.test(ua)) return "Linux computer";
	return "Another browser";
}

// ---- the nearby flow: a device on the start sheet says that it is there --------------------------

/** A device that can be found on this network, as the main device sees it. */
export interface NearDevice {
	id: string;
	label: string;
	state: "idle" | "invited" | "declined";
}

/** A question from a main device: pair this device as its remote? */
export interface NearInvite {
	room: string;
	from: string;
}

const TAG_KEY = "cata-near-tag";
const TAG_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no look-alikes: no 0/O and no 1/I
const TAG = /^[A-HJ-NP-Z2-9]{4}$/;
let tag: string | null = null;

/** Four characters that tell two devices of the same kind apart, kept for this tab. */
export function nearTag(): string {
	if (tag) return tag;
	try {
		const kept = sessionStorage.getItem(TAG_KEY);
		if (kept && TAG.test(kept)) {
			tag = kept;
			return tag;
		}
	} catch {
		// not remembered; a new tag works the same
	}
	tag = [...crypto.getRandomValues(new Uint8Array(4))]
		.map((byte) => TAG_CHARS[byte % TAG_CHARS.length])
		.join("");
	try {
		sessionStorage.setItem(TAG_KEY, tag);
	} catch {
		// not remembered; a new tag works the same
	}
	return tag;
}

/** This device as the other device sees it, for example "iPhone · K7Q2". */
export const nearLabel = () => `${deviceName()} · ${nearTag()}`;

/** Say that this device can be found. The reply has the secret that keeps the presence this tab's. */
export async function registerNear(label: string): Promise<{ id: string; key: string } | null> {
	const res = await post("/pair/near", { label });
	if (res.status !== 200 || !res.body) return null;
	return { id: String(res.body.id), key: String(res.body.key) };
}

/**
 * Wait until the invite for this device is different from `have` (the room of the invite on screen, or
 * "" for none). Then the new invite, or null when the main device took it back. "gone": register again.
 */
export async function pollNear(
	id: string,
	key: string,
	have: string,
	wait: () => boolean,
): Promise<{ invite: NearInvite | null } | "timeout" | "gone" | "refused"> {
	const query = `key=${encodeURIComponent(key)}&have=${encodeURIComponent(have)}`;
	const res = await signal(`/pair/near/${id}?${query}`, { wait });
	if (res.status === 200 && res.body) {
		const invite = res.body.invite as Record<string, unknown> | null;
		return {
			invite:
				invite && typeof invite.room === "string" && typeof invite.from === "string"
					? { room: invite.room, from: invite.from }
					: null,
		};
	}
	if (res.status === 204) return "timeout";
	if (res.status === 404) return "gone";
	return "refused";
}

export async function declineNear(id: string, key: string): Promise<void> {
	await post(`/pair/near/${id}/decline`, { key }).catch(() => undefined);
}

/** Stop being findable. `keepalive`, so that it also arrives when the tab closes. */
export async function deleteNear(id: string, key: string): Promise<void> {
	await fetch(`/pair/near/${id}?key=${encodeURIComponent(key)}`, { method: "DELETE", keepalive: true }).catch(
		() => undefined,
	);
}

/** The devices that can be found in the group of the main device's room. */
export async function listNear(id: string, key: string): Promise<NearDevice[]> {
	const res = await signal(`/pair/${id}/near?key=${encodeURIComponent(key)}`).catch(() => null);
	if (res?.status !== 200 || !res.body) return [];
	const devices = Array.isArray(res.body.devices) ? res.body.devices : [];
	return devices.flatMap((device): NearDevice[] => {
		if (!device || typeof device !== "object") return [];
		const { id: nearId, label, state } = device as Record<string, unknown>;
		if (typeof nearId !== "string" || typeof label !== "string") return [];
		return [
			{
				id: nearId,
				label,
				state: state === "invited" || state === "declined" ? state : "idle",
			},
		];
	});
}

/** Ask a device to accept this main device. Returns the status: 204, 404, 409 or 429. */
export async function inviteNear(id: string, key: string, to: string, from: string): Promise<number> {
	const res = await post(`/pair/${id}/invite`, { key, to, from }).catch(() => null);
	return res?.status ?? 0;
}

/** Ask the pairing server; long waits come back empty (204) and are asked again until `until()` is false. */
export async function signal(
	path: string,
	init?: RequestInit & { wait?: () => boolean },
): Promise<{ status: number; body: Record<string, unknown> | null }> {
	for (;;) {
		const res = await fetch(path, { cache: "no-store", ...init });
		if (res.status === 204 && init?.method !== "POST" && init?.method !== "DELETE" && init?.wait?.())
			continue;
		const body = res.status === 200 ? ((await res.json()) as Record<string, unknown>) : null;
		return { status: res.status, body };
	}
}

export const post = (path: string, body: unknown) =>
	signal(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});

/** The address the phone opens: this page, with the code after #pair=. */
export function pairUrl(code: string): string {
	const lan = typeof __PAIR_HOST__ === "string" ? __PAIR_HOST__ : "";
	const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
	const origin = lan && local ? `http://${lan}:${location.port}` : location.origin;
	return `${origin}${location.pathname}#pair=${code}`;
}
