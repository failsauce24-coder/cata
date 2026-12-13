// The way in, while this page has no amp: connect by USB or pair with a computer that has one.
// On phones or browsers without Web MIDI, phone pairing leads automatically. Without an amp, the demo.

import { type AmpInfo, TESTED } from "cata-core";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { demo, leftDemo, openDemo, simulated } from "../demo.ts";
import { remote } from "../device.ts";
import { type NearInvite, nearLabel } from "../pair/link.ts";
import {
	acceptInvite,
	canBeFound,
	declineInvite,
	nearInviteOpen,
	setNearConditions,
	useNearInvite,
} from "../pair/near.ts";
import { useDialogFocus } from "./focus.ts";
import { Icon } from "./Icon.tsx";
import { canScan, JoinForm } from "./Pair.tsx";
import { SourceLink } from "./SourceLink.tsx";
import { connectOrRead, useUi } from "./store.ts";
import { welcomeShowing } from "./Welcome.tsx";

let open = !remote && !welcomeShowing();
const listeners = new Set<() => void>();

function set(next: boolean): void {
	open = next;
	for (const listener of listeners) listener();
}

window.addEventListener("cata:welcome-closed", () => {
	if (!remote) set(true);
});

export const openStart = () => set(true);
export const closeStart = () => set(false);

/** The simulated amp (demo.ts) needs no Web MIDI, so it works in every browser. */
const hasMidi = () => simulated || "requestMIDIAccess" in navigator;

function Half(props: {
	icon: "amp" | "remote";
	title: string;
	kind: "usb" | "pair";
	children: ComponentChildren;
}) {
	return (
		<section class={`half ${props.kind}-half`} aria-label={props.title}>
			<div class="halfhead">
				<span class="halficon">
					<Icon name={props.icon} size={22} />
				</span>
				<h3>{props.title}</h3>
			</div>
			{props.children}
		</section>
	);
}

/** One amp in the list: a live dot, its name, and what it said about itself. */
function AmpRow(props: { name: string; info: AmpInfo | null | undefined }) {
	const { info } = props;
	return (
		<>
			<span class="dot on" aria-hidden="true" />
			<b class="aname">{props.name}</b>
			<span class="afw">
				{info === undefined
					? "Asking…"
					: info === null
						? "No answer. Is Catalyst Edit open?"
						: info.model
							? `Firmware ${info.firmware ?? "unknown"}`
							: "Unknown model"}
			</span>
			{info?.tested && <span class="tag ok">Tested</span>}
			{info && !info.tested && <span class="tag warn">Not tested</span>}
		</>
	);
}

/** Connect an amp on this device: the amps the browser sees, as a short list, then one button. */
function ConnectHalf() {
	const { snap, amps, ampInfo } = useUi();
	const { state, message } = snap.midi;
	const connecting = state === "connecting";
	const [picked, setPicked] = useState<string | null>(null);
	const chosen = amps?.find((amp) => amp.id === picked) ?? amps?.[0];
	const index = chosen && amps ? amps.indexOf(chosen) : -1;
	const name = chosen ? `${chosen.name}${amps && amps.length > 1 ? ` (${index + 1})` : ""}` : "";
	const info = chosen ? ampInfo[chosen.id] : undefined;

	let list: ComponentChildren;
	let button: ComponentChildren;
	if (!hasMidi()) {
		list = (
			<p class="warn">This browser has no Web MIDI. Use Chrome or Edge, or use this device as a remote.</p>
		);
	} else if (amps === null) {
		list = <p class="hint">Select “Allow” when the browser asks for MIDI device access.</p>;
		button = (
			<button class="apply big" type="button" disabled={connecting} onClick={() => void connectOrRead()}>
				{connecting ? "Connecting…" : "Connect"}
			</button>
		);
	} else {
		list = (
			<fieldset class="amplist">
				<legend class="listcap">
					{amps.length > 1 ? `${amps.length} amps found` : amps.length === 1 ? "Amp found" : "Amps"}
				</legend>
				{amps.length === 0 ? (
					<div class="arow searching">
						<span class="dot" aria-hidden="true" />
						<span class="afw">Looking for the amp…</span>
					</div>
				) : amps.length === 1 && amps[0] ? (
					<div class="arow">
						<AmpRow name={amps[0].name} info={ampInfo[amps[0].id]} />
					</div>
				) : (
					amps.map((amp, i) => (
						<button
							key={amp.id}
							type="button"
							aria-pressed={amp === chosen}
							class={`arow pick${amp === chosen ? " chosen" : ""}`}
							onClick={() => setPicked(amp.id)}
						>
							<AmpRow name={`${amp.name} (${i + 1})`} info={ampInfo[amp.id]} />
						</button>
					))
				)}
			</fieldset>
		);
		button = (
			<button
				class="apply big"
				type="button"
				disabled={connecting || !chosen}
				onClick={() => chosen && void connectOrRead(chosen.id)}
			>
				{connecting ? "Connecting…" : chosen ? `Connect to ${name}` : "No amp found"}
			</button>
		);
	}
	return (
		<Half icon="amp" title="Connect the amp" kind="usb">
			<ol class="steps">
				<li>Plug the amp in over USB.</li>
				<li>Power the amp on.</li>
				<li>Close Catalyst Edit before connecting.</li>
			</ol>
			<div class="halfend">
				{list}
				{info && !info.tested && (
					<p class="warn small">
						Tested only on the {TESTED.models.join(" and the ")} with firmware {TESTED.firmware}. Some values
						can be wrong. Export your presets first.
					</p>
				)}
				{message && state !== "connecting" && <p class="warn small">{message}</p>}
				{button}
			</div>
		</Half>
	);
}

function PairHalf() {
	const scan = canScan()
		? "Scan the QR code below, or enter the 6-digit code."
		: "Scan the QR code with the camera of this device, or enter the 6 digits below.";
	return (
		<Half icon="remote" title="Use as a remote" kind="pair">
			<ol class="steps">
				<li>Join the same local Wi-Fi network with any VPN turned off.</li>
				<li>On the main device, the one connected to the amp, open Cata and select “Remote control”.</li>
				{canBeFound() ? (
					<>
						<li class="nearself">
							On the main device, select <b>{nearLabel()}</b> under “Devices nearby”. Then accept on this
							device.
						</li>
						<li>Or {scan.charAt(0).toLowerCase() + scan.slice(1)}</li>
					</>
				) : (
					<li>{scan}</li>
				)}
			</ol>
			<div class="halfend">
				<JoinForm intro={false} />
			</div>
		</Half>
	);
}

/** A main device asks to use this device as its remote. Only Accept pairs. */
function NearInviteDialog({ invite }: { invite: NearInvite }) {
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, true);
	return (
		<div class="modal nearmodal">
			<div
				class="sheet"
				ref={sheet}
				tabIndex={-1}
				role="alertdialog"
				aria-modal="true"
				aria-labelledby="near-invite-title"
				aria-describedby="near-invite-text"
			>
				<header>
					<h2 id="near-invite-title">Pair with {invite.from}?</h2>
				</header>
				<div class="savebody">
					<p id="near-invite-text">
						<b>{invite.from}</b> wants to use this device as its remote. Accept only if you started this.
					</p>
					<div class="actions">
						<button class="btn" type="button" onClick={() => void declineInvite()}>
							Decline
						</button>
						<button class="apply" type="button" onClick={() => void acceptInvite()}>
							Accept
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}

export function Start() {
	const [, redraw] = useState(0);
	const [narrow, setNarrow] = useState(() => window.innerWidth <= 760);
	const { snap } = useUi();
	const connected = snap.midi.state === "connected";
	const visible = open && !remote && !connected;
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, visible);
	const invite = useNearInvite();

	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		const onResize = () => setNarrow(window.innerWidth <= 760);
		window.addEventListener("resize", onResize);
		return () => {
			listeners.delete(listener);
			window.removeEventListener("resize", onResize);
		};
	}, []);
	useEffect(() => {
		if (connected && open) set(false);
	}, [connected]);
	// Main devices nearby can find this device while the sheet is open.
	useEffect(() => {
		setNearConditions(visible);
		return () => setNearConditions(false);
	}, [visible]);
	useEffect(() => {
		if (!visible) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			if (nearInviteOpen()) void declineInvite();
			else set(false);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [visible]);

	if (!visible) return null;
	const phoneFirst = !hasMidi() || narrow;

	return (
		<>
			<div class="modal start">
				<div
					class="sheet startsheet"
					ref={sheet}
					tabIndex={-1}
					role="dialog"
					aria-modal="true"
					aria-labelledby="start-title"
				>
					<header>
						<h2 id="start-title">
							<img src="/icon.svg" alt="" width="30" height="30" />
							How do you want to start?
						</h2>
						<button
							type="button"
							class="toast-close sheet-close"
							aria-label="Close"
							data-no-autofocus
							onClick={() => set(false)}
						>
							<Icon name="close" size={18} />
						</button>
					</header>
					<div class={`halves${phoneFirst ? " phone-first" : ""}`}>
						{phoneFirst ? <PairHalf /> : <ConnectHalf />}
						<div class="or" aria-hidden="true">
							<span>or</span>
						</div>
						{phoneFirst ? <ConnectHalf /> : <PairHalf />}
					</div>
					{!demo && (
						<div class={`startfoot${leftDemo ? " left-demo" : ""}`}>
							{leftDemo ? (
								<p role="status">
									<b>You left the demo.</b>
									<span class="long">
										{" "}
										This page works with a real amp. Your demo changes stay in the demo.
									</span>
								</p>
							) : (
								<p>
									<b>No amp at hand?</b>
									<span class="long">
										{" "}
										Turn the knobs of a simulated Catalyst 60. Nothing goes to a real amp.
									</span>
								</p>
							)}
							<button class="btn" type="button" onClick={() => openDemo(true)}>
								{leftDemo ? "Back to the demo" : "Try a demo amp"}
							</button>
							<div class="startsource">
								<SourceLink />
							</div>
						</div>
					)}
				</div>
			</div>
			{invite && <NearInviteDialog invite={invite} />}
		</>
	);
}
