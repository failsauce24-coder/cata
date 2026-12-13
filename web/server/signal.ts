// Pairing a phone with the computer that has the amp: the server only passes two messages between them,
// once, and forgets them. After that the two browsers talk to each other directly over the local network.
//
//   computer  POST /pair  [{id, key}]           -> { id, code, key }  a room, open for ten minutes
//   phone     POST /pair/<id|code>/offer {message}   -> 204           only the first phone gets in
//   computer  GET  /pair/<id>/offer?key=        -> { message }|204    waits up to 25 s for the phone
//   computer  POST /pair/<id>/answer {key, message}  -> 204
//   phone     GET  /pair/<id|code>/answer       -> { message }|204    waits up to 25 s for the computer
//   computer  DELETE /pair/<id>?key=            -> 204                closes the room
//
// A room has two names. The id is long and random: it is in the QR code, and whoever has it is in, as
// nobody can guess it. The six-digit code is for typing; it could be guessed, so each address gets only
// a few wrong codes. To let a paired phone back in after the connection drops, the computer opens a
// room under an id it chose and shared with the phone only (no code then). A room under that id that is
// still open is replaced only with its key: another phone that has the id cannot take the computer's place.
//
// Nearby: a device that shows the start sheet (no amp, not a remote) can announce itself. The main
// device lists the announcements from its network group and invites one: that click is the owner's
// consent. The invited device asks its user; only Accept opens the usual pairing link, with the room
// id from the invite. The group is the address that the server sees (see bucket() below). It is never
// sent to a client, and it grants nothing.
//
// Limits, so that one client cannot stop pairing for all: rooms in all, rooms from one address, requests
// that wait in one room, presences in all, presences from one group, and invites from one room.
//
// The messages are opaque to the server. Plain Node; no packages. Used by the dev server
// (vite.config.ts) and by server/serve.ts. Behind a proxy, set TRUST_PROXY=1 so that the limits count the
// address of the client (X-Forwarded-For), not the proxy's. Other values than 1 do not trust the proxy.

import { randomBytes, randomInt } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

const ROOM_MS = 10 * 60_000;
const WAIT_MS = 25_000;
const MAX_BODY = 64 * 1024;
const MAX_ROOMS = 500;
const MAX_ROOMS_FROM_ONE = 20; // one computer needs one; a home or an office shares one address
const MAX_WAITING = 4; // the computer and the phone, and a request that is late to close
const ID = /^[0-9a-f]{32}$/;
const CODE = /^\d{6}$/;
const WRONG_CODES = 10;
const WRONG_CODES_MS = 10 * 60_000;

// A presence stays findable for 40 s after its last poll; a live tab polls again at least every 25 s.
const NEAR_MS = 40_000;
const MAX_NEAR = 500;
const MAX_NEAR_PER_BUCKET = 20;
const MAX_NEAR_LIST = 8;
const MAX_INVITES = 10;

interface Room {
	key: string;
	from: string;
	code: string | null;
	offer: string | null;
	answer: string | null;
	until: number;
	invites: number;
	waiting: Set<() => void>;
}

interface Invite {
	room: string;
	from: string;
}

interface Presence {
	key: string;
	label: string;
	bucket: string;
	until: number;
	invite: Invite | null;
	/** The room whose last invite this device declined: only that main device sees "declined". */
	declinedBy: string | null;
	waiting: Set<() => void>;
}

const rooms = new Map<string, Room>();
const codes = new Map<string, string>(); // six-digit code -> id
const wrong = new Map<string, { count: number; until: number }>(); // address -> wrong codes lately
const presences = new Map<string, Presence>();

function wakeAll(place: { waiting: Set<() => void> }): void {
	for (const wake of [...place.waiting]) wake();
}

function close(id: string): void {
	const room = rooms.get(id);
	if (!room) return;
	rooms.delete(id);
	if (room.code) codes.delete(room.code);
	wakeAll(room);
	// An invite is only good while the room that sent it is open.
	for (const presence of presences.values()) {
		if (presence.declinedBy === id) presence.declinedBy = null;
		if (presence.invite?.room !== id) continue;
		presence.invite = null;
		wakeAll(presence);
	}
}

function dropPresence(id: string): void {
	const presence = presences.get(id);
	if (!presence) return;
	presences.delete(id);
	wakeAll(presence);
}

function sweep(): void {
	const now = Date.now();
	for (const [id, room] of rooms) if (room.until < now) close(id);
	for (const [id, presence] of presences) if (presence.until < now) dropPresence(id);
	for (const [address, tally] of wrong) if (tally.until < now) wrong.delete(address);
}

// ---- the network group of a request ----------------------------------------------------------------
// Two devices share a group when the server sees the same private network, the same exact public IPv4
// address, or the same IPv6 /64. The group is a hint for discovery only; it grants nothing. It never
// goes to a client.

function private4(ip: string): boolean {
	const parts = ip.split(".");
	if (parts.length !== 4) return false;
	const bytes = parts.map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : Number.NaN));
	if (bytes.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 255)) return false;
	const [a = 0, b = 0] = bytes;
	return (
		a === 10 ||
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 168) ||
		a === 127 ||
		(a === 169 && b === 254)
	);
}

function expand6(ip: string): string[] | null {
	const parts = ip.split("::");
	if (parts.length > 2) return null;
	const head = parts[0] ? parts[0].split(":") : [];
	const tail = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
	const all = [...head, ...tail];
	if (all.some((hextet) => !/^[0-9a-f]{1,4}$/.test(hextet))) return null;
	if (parts.length === 1) return all.length === 8 ? all : null;
	const missing = 8 - all.length;
	if (missing < 1) return null;
	return [...head, ...Array<string>(missing).fill("0"), ...tail];
}

function private6(parts: string[]): boolean {
	const first = Number.parseInt(parts[0] ?? "0", 16);
	if (first >= 0xfc00 && first <= 0xfdff) return true; // unique local
	if (first >= 0xfe80 && first <= 0xfebf) return true; // link local
	const loopback = parts.slice(0, 7).every((hextet) => Number.parseInt(hextet, 16) === 0);
	return loopback && Number.parseInt(parts[7] ?? "0", 16) === 1;
}

/**
 * The network group of an address. Private and loopback addresses are one group, "lan". An IPv6
 * address is its first four hextets, so that a rotating address stays in one group. Any other
 * address is used as it is. Pure, so that the rule is easy to test.
 */
export function bucket(address: string): string {
	let ip = address.trim().toLowerCase();
	const zone = ip.indexOf("%");
	if (zone >= 0) ip = ip.slice(0, zone);
	if (ip.startsWith("::ffff:") && ip.includes(".")) ip = ip.slice(7);
	if (!ip.includes(":")) return private4(ip) ? "lan" : ip;
	const parts = expand6(ip);
	if (!parts) return ip;
	if (private6(parts)) return "lan";
	return parts
		.slice(0, 4)
		.map((hextet) => hextet.replace(/^0+/, "") || "0")
		.join(":");
}

function newCode(): string {
	for (;;) {
		const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
		if (!codes.has(code)) return code;
	}
}

const newId = () => randomBytes(16).toString("hex");

/**
 * Where a request comes from. Behind a proxy (TRUST_PROXY), the last address in X-Forwarded-For: the one the
 * proxy added. The addresses before it come from the client, which can write anything there.
 */
function address(req: IncomingMessage): string {
	const forwarded = process.env.TRUST_PROXY === "1" ? String(req.headers["x-forwarded-for"] ?? "") : "";
	return forwarded.split(",").pop()?.trim() || req.socket.remoteAddress || "?";
}

/** Answer, and report the request as handled. */
function reply(res: ServerResponse, status: number, body?: unknown): true {
	res.statusCode = status;
	res.setHeader("Cache-Control", "no-store");
	if (body === undefined) {
		res.end();
	} else {
		res.setHeader("Content-Type", "application/json");
		res.end(JSON.stringify(body));
	}
	return true;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown> | null> {
	let size = 0;
	const chunks: Buffer[] = [];
	for await (const chunk of req) {
		size += (chunk as Buffer).length;
		if (size > MAX_BODY) return null;
		chunks.push(chunk as Buffer);
	}
	if (size === 0) return {};
	try {
		const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

/**
 * Wait until `ready()` gives something, the room closes, or the wait runs out. Undefined when too many
 * requests wait in the room already.
 */
function waitFor(
	place: { waiting: Set<() => void> },
	req: IncomingMessage,
	ready: () => string | null,
): Promise<string | null | undefined> {
	const now = ready();
	if (now !== null) return Promise.resolve(now);
	if (place.waiting.size >= MAX_WAITING) return Promise.resolve(undefined);
	return new Promise((resolve) => {
		const done = () => {
			clearTimeout(timer);
			place.waiting.delete(done);
			req.off("close", done);
			resolve(ready());
		};
		const timer = setTimeout(done, WAIT_MS);
		place.waiting.add(done);
		req.on("close", done);
	});
}

/** A label for a list: plain text, no control characters, at most 40 characters. */
function cleanLabel(value: unknown): string {
	if (typeof value !== "string") return "";
	const control = (c: number) => c < 0x20 || (c >= 0x7f && c <= 0x9f);
	return [...value]
		.filter((ch) => !control(ch.codePointAt(0) ?? 0))
		.join("")
		.trim()
		.slice(0, 40);
}

async function registerNear(req: IncomingMessage, res: ServerResponse): Promise<true> {
	const body = await readJson(req);
	if (!body) return reply(res, 400);
	const label = cleanLabel(body.label);
	if (!label) return reply(res, 400);
	if (presences.size >= MAX_NEAR) return reply(res, 503);
	const group = bucket(address(req));
	let count = 0;
	for (const presence of presences.values()) if (presence.bucket === group) count++;
	if (count >= MAX_NEAR_PER_BUCKET) return reply(res, 429);
	const id = newId();
	const key = newId();
	presences.set(id, {
		key,
		label,
		bucket: group,
		until: Date.now() + NEAR_MS,
		invite: null,
		declinedBy: null,
		waiting: new Set(),
	});
	return reply(res, 200, { id, key });
}

/**
 * Wait until the invite of a presence is different from `have` (the room of the invite that the tab
 * shows, or empty for none). Then `{invite}`: the new invite, or null when it was taken back. 204 when
 * nothing changed in the wait.
 */
async function pollNear(req: IncomingMessage, res: ServerResponse, id: string, url: URL): Promise<true> {
	const presence = presences.get(id);
	if (!presence) return reply(res, 404);
	if (url.searchParams.get("key") !== presence.key) return reply(res, 403);
	const have = url.searchParams.get("have") ?? "";
	presence.until = Date.now() + NEAR_MS;
	const woke = await waitFor(presence, req, () =>
		(presence.invite?.room ?? "") !== have ? "changed" : null,
	);
	if (woke === undefined) return reply(res, 429);
	if (!presences.has(id)) return reply(res, 404);
	presence.until = Date.now() + NEAR_MS;
	return woke === null ? reply(res, 204) : reply(res, 200, { invite: presence.invite });
}

async function declineNear(req: IncomingMessage, res: ServerResponse, id: string): Promise<true> {
	const presence = presences.get(id);
	if (!presence) return reply(res, 404);
	const body = await readJson(req);
	if (!body || body.key !== presence.key) return reply(res, 403);
	presence.declinedBy = presence.invite?.room ?? presence.declinedBy;
	presence.invite = null;
	wakeAll(presence);
	return reply(res, 204);
}

function deleteNear(res: ServerResponse, id: string, url: URL): true {
	const presence = presences.get(id);
	if (!presence) return reply(res, 404);
	if (url.searchParams.get("key") !== presence.key) return reply(res, 403);
	dropPresence(id);
	return reply(res, 204);
}

/** Handle a request under /pair. Returns false for any other path, so that the caller can serve it. */
export async function handlePair(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
	const url = new URL(req.url ?? "/", "http://x");
	const [first, name = "", what, ...rest] = url.pathname.split("/").filter(Boolean);
	if (first !== "pair") return false;
	sweep();
	const method = req.method ?? "GET";

	if (name === "near") {
		if (!what) {
			if (method !== "POST") return reply(res, 405);
			return registerNear(req, res);
		}
		if (rest.length > 1 || (rest.length === 1 && rest[0] !== "decline")) return reply(res, 404);
		if (rest.length === 1) {
			if (method !== "POST") return reply(res, 405);
			return declineNear(req, res, what);
		}
		if (method === "GET") return pollNear(req, res, what, url);
		if (method === "DELETE") return deleteNear(res, what, url);
		return reply(res, 405);
	}

	if (rest.length > 0) return reply(res, 404);

	if (!name && method === "POST") {
		const body = await readJson(req);
		if (!body) return reply(res, 400);
		const chosen = typeof body.id === "string" && ID.test(body.id) ? body.id : null;
		const open = chosen ? rooms.get(chosen) : undefined;
		if (chosen && open) {
			if (body.key !== open.key) return reply(res, 409);
			close(chosen);
		}
		if (rooms.size >= MAX_ROOMS) return reply(res, 503);
		const from = address(req);
		let mine = 0;
		for (const room of rooms.values()) if (room.from === from) mine++;
		if (mine >= MAX_ROOMS_FROM_ONE) return reply(res, 429);
		const id = chosen ?? newId();
		const code = chosen ? null : newCode();
		const key = newId();
		const until = Date.now() + ROOM_MS;
		rooms.set(id, { key, from, code, offer: null, answer: null, until, invites: 0, waiting: new Set() });
		if (code) codes.set(code, id);
		return reply(res, 200, { id, code, key });
	}

	// The room, by its id or by its code. Wrong codes are counted, and too many are refused for a while.
	let id = name;
	if (CODE.test(name)) {
		const from = address(req);
		const tally = wrong.get(from);
		if (tally && tally.count >= WRONG_CODES) return reply(res, 429);
		const found = codes.get(name);
		if (!found) {
			wrong.set(from, { count: (tally?.count ?? 0) + 1, until: Date.now() + WRONG_CODES_MS });
			return reply(res, 404);
		}
		id = found;
	} else if (!ID.test(name)) {
		return reply(res, 404);
	}
	const room = rooms.get(id);
	if (!room) return reply(res, 404);
	const isComputer = (key: unknown) => key === room.key;

	if (!what && method === "DELETE") {
		if (!isComputer(url.searchParams.get("key"))) return reply(res, 403);
		close(id);
		return reply(res, 204);
	}
	if (what === "near" && method === "GET") {
		if (!isComputer(url.searchParams.get("key"))) return reply(res, 403);
		const group = bucket(address(req));
		const devices = [...presences.entries()]
			.reverse() // newest first
			.filter(([, presence]) => presence.bucket === group)
			.slice(0, MAX_NEAR_LIST)
			.map(([nearId, presence]) => ({
				id: nearId,
				label: presence.label,
				state: presence.invite?.room === id ? "invited" : presence.declinedBy === id ? "declined" : "idle",
			}));
		return reply(res, 200, { devices });
	}
	if (what === "invite" && method === "POST") {
		const body = await readJson(req);
		if (!isComputer(body?.key)) return reply(res, 403);
		if (room.invites >= MAX_INVITES) return reply(res, 429);
		const presence = typeof body?.to === "string" ? presences.get(body.to) : undefined;
		if (!presence || presence.bucket !== bucket(address(req))) return reply(res, 404);
		if (presence.invite && presence.invite.room !== id) return reply(res, 409);
		room.invites++;
		presence.invite = { room: id, from: cleanLabel(body?.from) || "A device" };
		presence.declinedBy = null;
		presence.until = Date.now() + NEAR_MS;
		wakeAll(presence);
		return reply(res, 204);
	}
	if (what === "offer" && method === "POST") {
		const body = await readJson(req);
		if (typeof body?.message !== "string") return reply(res, 400);
		if (room.offer !== null) return reply(res, 409); // another phone is already in
		room.offer = body.message;
		wakeAll(room);
		return reply(res, 204);
	}
	if (what === "offer" && method === "GET") {
		if (!isComputer(url.searchParams.get("key"))) return reply(res, 403);
		const message = await waitFor(room, req, () => room.offer);
		if (message === undefined) return reply(res, 429);
		return message === null ? reply(res, rooms.has(id) ? 204 : 404) : reply(res, 200, { message });
	}
	if (what === "answer" && method === "POST") {
		const body = await readJson(req);
		if (!isComputer(body?.key)) return reply(res, 403);
		if (typeof body?.message !== "string") return reply(res, 400);
		room.answer = body.message;
		wakeAll(room);
		return reply(res, 204);
	}
	if (what === "answer" && method === "GET") {
		const message = await waitFor(room, req, () => room.answer);
		if (message === undefined) return reply(res, 429);
		if (message !== null) close(id); // both have what they need: the room is done
		return message === null ? reply(res, rooms.has(id) ? 204 : 404) : reply(res, 200, { message });
	}
	return reply(res, 405);
}
