// The findable side of pairing: while the start sheet is open on a device that is not a remote and has
// no amp, the tab tells the pairing server that it is there. A main device on the same network can then
// invite it. The user answers here; only Accept opens the usual pairing link, with the room of the invite.

import { useEffect, useState } from "preact/hooks";
import { declineNear, deleteNear, type NearInvite, nearLabel, pollNear, registerNear } from "./link.ts";

let wanted = false;
// Each start gets a number; work from an older one stops when it sees a newer one.
let generation = 0;
let running = false;
let presence: { id: string; key: string } | null = null;
let invite: NearInvite | null = null;
const listeners = new Set<() => void>();

function notify(): void {
	for (const listener of listeners) listener();
}

/** Can this browser pair at all? Without WebRTC, a remote cannot connect, so it is not findable. */
export const canBeFound = () => typeof RTCPeerConnection !== "undefined";

/** Is a question from a main device on screen? Escape then declines it. */
export const nearInviteOpen = () => invite !== null;

/** The question from a main device, or null. The component is drawn again on every change. */
export function useNearInvite(): NearInvite | null {
	const [, redraw] = useState(0);
	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	return invite;
}

/**
 * Say whether this tab may be found: the start sheet is open, this is not a remote, and no amp is
 * connected. It is found only while the page is visible, too.
 */
export function setNearConditions(on: boolean): void {
	if (wanted === on) return;
	wanted = on;
	update();
}

function update(): void {
	const should = wanted && canBeFound() && document.visibilityState === "visible";
	if (should && !running) start();
	else if (!should && running) stop();
}

function start(): void {
	running = true;
	void loop(++generation);
}

/** End the presence now: remove it from the server, and let a waiting poll go. */
function stop(): void {
	generation++;
	running = false;
	const mine = presence;
	presence = null;
	invite = null;
	if (mine) void deleteNear(mine.id, mine.key);
	notify();
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function loop(my: number): Promise<void> {
	const alive = () => my === generation;
	while (alive()) {
		const registered = await registerNear(nearLabel()).catch(() => null);
		if (!alive()) {
			if (registered) void deleteNear(registered.id, registered.key);
			return;
		}
		if (!registered) {
			await pause(3000);
			continue;
		}
		presence = registered;
		notify();
		for (;;) {
			const result = await pollNear(registered.id, registered.key, invite?.room ?? "", alive).catch(
				() => "refused" as const,
			);
			if (!alive()) return;
			if (result === "timeout") continue;
			if (result === "gone" || result === "refused") break;
			invite = result.invite;
			notify();
		}
		// The server forgot this presence, or refused it: make a new one, a little later.
		presence = null;
		invite = null;
		notify();
		await pause(2000);
	}
}

/** Accept: become a remote of that main device, through the usual pairing link. */
export async function acceptInvite(): Promise<void> {
	const now = invite;
	if (!now) return;
	stop(); // the presence goes first, so that the main device does not show a stale row
	location.hash = `pair=${now.room}`;
}

/** Decline: stay findable; the main device shows its Pair button again. */
export async function declineInvite(): Promise<void> {
	const mine = presence;
	if (!invite) return;
	invite = null;
	notify();
	if (mine) await declineNear(mine.id, mine.key);
}

document.addEventListener("visibilitychange", update);
// A closed tab tells the server at once, so that main devices do not list it any longer.
window.addEventListener("pagehide", () => {
	if (running) stop();
});
window.addEventListener("pageshow", update);
