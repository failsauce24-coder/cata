import { TESTED } from "cata-core";
import type { JSX } from "preact";
import { useEffect, useState } from "preact/hooks";
import { demo, openDemo } from "../demo.ts";
import { remote } from "../device.ts";
import { usePairHost } from "../pair/host.ts";
import { Cards } from "./Cards.tsx";
import { Chain } from "./Chain.tsx";
import { TapTempo } from "./controls.tsx";
import { Dialogs } from "./dialogs.tsx";
import { Icon } from "./Icon.tsx";
import { editedCount } from "./manager.ts";
import { Celebration, GuestNotice, PairButton, PairDialog } from "./Pair.tsx";
import { PresetsButton, Sidebar } from "./Presets.tsx";
import { Rail } from "./Rail.tsx";
import { Readout } from "./Readout.tsx";
import { SourceLink } from "./SourceLink.tsx";
import { openStart, Start } from "./Start.tsx";
import {
	ask,
	connectOrRead,
	cycleTheme,
	disconnect,
	dismissToast,
	isNarrow,
	SIDE_WIDTH,
	setSide,
	setSideWidth,
	setFootswitch1Assignment,
	setFootswitch2Assignment,
	sendFootswitch1Position,
	undoLast,
	untested,
	useUi,
} from "./store.ts";
import { showWelcome, Welcome } from "./Welcome.tsx";

/** The edge of the sidebar: drag it to make the sidebar wider or narrower. */
function SideGrip() {
	const { sideWidth } = useUi();
	const onPointerDown = (event: PointerEvent) => {
		const grip = event.currentTarget as HTMLElement;
		grip.setPointerCapture(event.pointerId);
		const move = (e: PointerEvent) => setSideWidth(e.clientX);
		const end = (e: PointerEvent) => {
			setSideWidth(e.clientX, true);
			grip.removeEventListener("pointermove", move);
			grip.removeEventListener("pointerup", end);
			grip.removeEventListener("pointercancel", end);
		};
		grip.addEventListener("pointermove", move);
		grip.addEventListener("pointerup", end);
		grip.addEventListener("pointercancel", end);
	};
	const onKeyDown = (event: KeyboardEvent) => {
		const step = event.key === "ArrowLeft" ? -16 : event.key === "ArrowRight" ? 16 : 0;
		if (!step) return;
		event.preventDefault();
		setSideWidth(sideWidth + step, true);
	};
	return (
		<div
			id="side-grip"
			role="separator"
			aria-orientation="vertical"
			aria-label="Sidebar width"
			aria-valuemin={SIDE_WIDTH.min}
			aria-valuemax={SIDE_WIDTH.max}
			aria-valuenow={sideWidth}
			tabIndex={0}
			onPointerDown={onPointerDown}
			onKeyDown={onKeyDown}
		/>
	);
}

/** Explicit Light / Dark theme switcher for bright studio vs dim rehearsal room use. */
function ThemeButton() {
	const { theme } = useUi();
	const dark =
		theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
	return (
		<button
			id="theme-toggle"
			class="btn iconbtn"
			type="button"
			aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
			data-tip={dark ? "Switch to daylight theme." : "Switch to low-glare dark theme."}
			onClick={cycleTheme}
		>
			<Icon name={dark ? "sun" : "moon"} size={16} />
		</button>
	);
}

/** Experimental FS1 position test: these labels send the requested PC/CC messages. */
function Footswitch1Test() {
	const { snap, working, reading } = useUi();
	const [midiTest, setMidiTest] = useState(false);
	if (snap.midi.state !== "connected") return null;
	const disabled = Boolean(working || reading);
	const fs1Value = snap.systemSettings.setting22;
	const selectFs1 = (event: JSX.TargetedEvent<HTMLSelectElement, Event>) => {
		const value = event.currentTarget.value;
		if (value === "midi-test") {
			// The custom test mode is Cata-only; G22=0 remains the amp's native Channel A/B assignment.
			setMidiTest(true);
			if (fs1Value !== 0) void setFootswitch1Assignment(0);
			return;
		}
		setMidiTest(false);
		void setFootswitch1Assignment(Number(value));
	};
	return (
		<div class="fs1-test" role="group" aria-label="Footswitch assignments and FS1 MIDI test">
			<span class="fs1-label" title="FS1 uses global setting 22; FS2 uses global setting 23.">
				FS1 G22 {fs1Value ?? "—"} · FS2 G23 {snap.systemSettings.setting23 ?? "—"}
			</span>
			<label class="fs1-label" for="fs1-assignment">FS1</label>
			<select
				id="fs1-assignment"
				class="btn"
				aria-label="FS1 assignment"
				value={midiTest ? "midi-test" : String(fs1Value ?? "")}
				disabled={disabled || fs1Value === null}
				onChange={selectFs1}
			>
				<option value="0">Channel A/B Select</option>
				<option value="1">Effect Bypass</option>
				<option value="2">Boost Bypass</option>
				<option value="3">Reverb Bypass</option>
				<option value="4">Effect + Reverb Bypass</option>
				<option value="5">Boost + Effect Bypass</option>
				<option value="6">Boost + Reverb Bypass</option>
				<option value="7">Tap Tempo</option>
				<option value="midi-test">MIDI Test (Cata only, G22 = 0)</option>
			</select>
			<label class="fs1-label" for="fs2-assignment">FS2</label>
			<select
				id="fs2-assignment"
				class="btn"
				aria-label="FS2 assignment"
				value={String(snap.systemSettings.setting23 ?? "")}
				disabled={disabled || snap.systemSettings.setting23 === null}
				onChange={(event) => void setFootswitch2Assignment(Number(event.currentTarget.value))}
			>
				<option value="0">Effect Bypass</option>
				<option value="1">Boost Bypass</option>
				<option value="2">Reverb Bypass</option>
				<option value="3">Effect + Reverb Bypass</option>
				<option value="4">Boost + Effect Bypass</option>
				<option value="5">Boost + Reverb Bypass</option>
				<option value="6">Tap Tempo</option>
				<option value="7">Channel A/B Select</option>
			</select>
			{midiTest && (
				<>
					<button class="btn" type="button" disabled={disabled} onClick={() => void sendFootswitch1Position(false)}>
						Off · PC 0
					</button>
					<button class="btn" type="button" disabled={disabled} onClick={() => void sendFootswitch1Position(true)}>
						On · CC 30 / 0
					</button>
				</>
			)}
		</div>
	);
}

/** Read everything from the amp again; only while connected. */
function ReadButton() {
	const { snap, reading } = useUi();
	if (snap.midi.state !== "connected") return null;
	return (
		<button
			id="read"
			class="btn iconbtn"
			type="button"
			disabled={reading}
			aria-label="Read from amp"
			data-tip="Read all settings from the amp again."
			onClick={() => void connectOrRead()}
		>
			<Icon name="read" />
			<span id="read-t" class="vh">
				{reading ? "Reading…" : "Read from amp"}
			</span>
		</button>
	);
}

/** Undo last knob or switch change; keyboard shortcut Ctrl/Cmd+Z. Stays mounted while connected so the header never shifts. */
function UndoButton() {
	const { snap, undoCount } = useUi();
	if (snap.midi.state !== "connected") return null;
	return (
		<button
			id="undo"
			class="btn iconbtn"
			type="button"
			disabled={undoCount === 0}
			aria-label="Undo last change"
			data-tip="Undo the last parameter change (Ctrl+Z)."
			onClick={undoLast}
		>
			<Icon name="undo" size={16} />
		</button>
	);
}

/**
 * The connection as one button that also says how it stands. Without an amp: Connect, which opens the
 * start sheet. With one: a live dot and the amp's name; confirms before dropping unsaved drafts or a paired phone.
 */
function ConnectionButton() {
	const { midi } = useUi().snap;
	const { state: pairState } = usePairHost();
	const { state, message } = midi;
	if (state === "connected") {
		// In the demo there is nothing to disconnect from: the button leaves the demo. Its drafts stay in
		// the demo, so only a connected remote needs a question.
		const leaving = demo && !remote;
		const onDisconnect = () => {
			const hasPhone = !remote && pairState.kind === "paired";
			if (leaving) {
				if (!hasPhone) return openDemo(false);
				ask({
					title: "Leave the demo?",
					lines: [`The remote (${pairState.name}) will lose access to the demo amp.`],
					action: "Leave the demo",
					working: "Leaving",
					run: async () => openDemo(false),
				});
				return;
			}
			const unsaved = editedCount(true);
			if (unsaved > 0 || hasPhone) {
				const reasons: string[] = [];
				if (unsaved > 0) {
					reasons.push(
						`${unsaved} preset${unsaved > 1 ? "s have" : " has"} unsaved changes kept as browser drafts.`,
					);
				}
				if (hasPhone) reasons.push(`The remote (${pairState.name}) will lose access to the amp.`);
				ask({
					title: remote ? "Stop the remote?" : "Disconnect from the amp?",
					lines: [
						...reasons,
						remote
							? "You can connect again later with a new code from the main device."
							: "Disconnect before opening Catalyst Edit. Reconnect any time to continue editing.",
					],
					action: remote ? "Stop remote" : "Disconnect",
					working: remote ? "Stopping" : "Disconnecting",
					run: () => disconnect(),
				});
				return;
			}
			void disconnect();
		};
		return (
			<button
				id="disconnect"
				class="btn conn on"
				type="button"
				aria-label={
					remote ? "Stop remote" : leaving ? "Leave the demo" : `Disconnect from ${midi.port ?? "the amp"}`
				}
				data-tip={
					remote
						? "Stop the remote. This device then works on its own again."
						: leaving
							? "Leave the demo and go to the start screen. Your demo changes stay in the demo."
							: "Disconnect from the amp. Do this before you open Catalyst Edit."
				}
				onClick={onDisconnect}
			>
				<span class="sdot" aria-hidden="true" />
				<span class="cname">{midi.port ?? "Connected"}</span>
				<span class="cact">{remote ? "Stop remote" : leaving ? "Leave demo" : "Disconnect"}</span>
				<span class="cicon" aria-hidden="true">
					<Icon name="power" size={16} />
				</span>
				<span id="status" class="vh">
					Connected
				</span>
			</button>
		);
	}
	if (remote) {
		return (
			<button id="read" class="btn conn" type="button" disabled>
				<span class="sdot" aria-hidden="true" />
				<span id="status">{message ?? "Waiting for the main device"}</span>
			</button>
		);
	}
	const lost = state === "lost";
	return (
		<button
			id="read"
			class={`btn conn primary${lost ? " lost" : ""}`}
			type="button"
			disabled={state === "connecting"}
			data-tip={message}
			onClick={openStart}
		>
			<span class="sdot" aria-hidden="true" />
			<span id="read-t">{state === "connecting" ? "Connecting…" : lost ? "Reconnect" : "Connect"}</span>
			<span id="status" class="vh">
				{state === "connecting" ? "Connecting…" : (message ?? "Not connected")}
			</span>
		</button>
	);
}

/** What to check after the amp went away, from the reason it went. */
function lostHint(reason: string | undefined): string {
	if (reason?.includes("disconnected")) return "Check the USB cable and that the amp is on.";
	if (reason?.includes("stopped answering")) {
		return "Close Catalyst Edit and other apps that use the amp. If that does not help, switch the amp off and on.";
	}
	return "Check the USB cable and that the amp is on.";
}

/** Where the user closed the Manual-mode note for good. */
const MANUAL_NOTE_KEY = "cata.manual-note.closed";

/**
 * In Manual the amp plays its panel knobs, but a change sent from here takes over that setting until
 * the knob on the amp is turned again. So the page and the panel can differ, and the page is right.
 */
/** In the demo: say so, all the time, and offer the way out. */
function DemoNote() {
	if (!demo) return null;
	return (
		<div id="demo-note" class="banner note" role="note">
			<span class="toast-text">
				Demo: a simulated Catalyst 60 in this browser. Nothing here goes to a real amp.
			</span>
			<button class="btn" type="button" onClick={() => openDemo(false)}>
				Leave the demo
			</button>
		</div>
	);
}

function ManualNote() {
	const { snap } = useUi();
	const [closed, setClosed] = useState(() => localStorage.getItem(MANUAL_NOTE_KEY) === "1");
	if (closed || snap.midi.state !== "connected" || snap.presetIndex !== 0) return null;
	return (
		<div id="manual-note" class="banner note" role="note">
			<span class="toast-text">
				Manual: the amp plays its own knobs. A change made here replaces that knob until you turn it on the
				amp, so the knobs on the amp can point somewhere else than the sound. This page shows the sound.
			</span>
			<button
				type="button"
				class="toast-close"
				aria-label="Close this note"
				onClick={() => {
					localStorage.setItem(MANUAL_NOTE_KEY, "1");
					setClosed(true);
				}}
			>
				<Icon name="close" size={14} />
			</button>
		</div>
	);
}

export function App() {
	const { snap, toast, sideOpen, activeKnob } = useUi();
	const { state } = snap.midi;
	const connected = state === "connected";
	const risk = untested(snap);

	useEffect(() => {
		const offline = state !== "connected";
		document.body.classList.toggle("offline", offline);
		for (const part of document.querySelectorAll<HTMLElement>("[data-needs-amp]")) part.inert = offline;
		document.body.classList.toggle("side-open", sideOpen);
	}, [state, sideOpen]);

	// Global keyboard shortcut: Ctrl/Cmd+Z for parameter undo when not typing in an input.
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== "z") return;
			const target = event.target as HTMLElement | null;
			if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
			if (document.querySelector(".modal:not([hidden])")) return;
			event.preventDefault();
			undoLast();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, []);

	// The deck bar sticks below the top bar: give it the height of the top bar.
	useEffect(() => {
		const top = document.querySelector<HTMLElement>(".top");
		if (!top) return;
		const keep = () => document.documentElement.style.setProperty("--top-h", `${top.offsetHeight}px`);
		const watch = new ResizeObserver(keep);
		watch.observe(top);
		keep();
		return () => watch.disconnect();
	}, []);

	// On a narrow screen the open sidebar covers the page: a tap outside it, or Escape, closes it.
	useEffect(() => {
		if (!sideOpen) return;
		const inside = (target: EventTarget | null) =>
			target instanceof Element && target.closest("#side, #presets, #readout, #modal") !== null;
		const onClick = (event: MouseEvent) => {
			if (isNarrow() && !inside(event.target)) setSide(false);
		};
		const onKey = (event: KeyboardEvent) => {
			if (isNarrow() && event.key === "Escape") setSide(false);
		};
		document.addEventListener("click", onClick);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("click", onClick);
			document.removeEventListener("keydown", onKey);
		};
	}, [sideOpen]);

	return (
		<>
			{sideOpen && <div class="side-scrim" aria-hidden="true" onClick={() => setSide(false)} />}
			<Sidebar />
			<SideGrip />
			<div class="workspace">
				<header class="top">
					<div class="brand">
						<PresetsButton />
						<h1 class="logo">
							<img src="/icon.svg" alt="" width="30" height="30" />
							<span>Cata</span>
						</h1>
					</div>
					<div class="top-right">
						<UndoButton />
						{connected && <Footswitch1Test />}
						{connected && (
							<span class="desk-tap">
								<TapTempo compact />
							</span>
						)}
						<ThemeButton />
						<PairButton />
						<ReadButton />
						<ConnectionButton />
					</div>
				</header>

				<div class="deck-bar">
					<Readout />
					<Chain />
				</div>

				{activeKnob && (
					<div
						id="knob-hud"
						class={`knob-hud${activeKnob.was ? " changed" : ""}`}
						role="status"
						aria-live="polite"
					>
						<div class="hud-now">
							<span class="hud-label">{activeKnob.label}</span>
							<strong class="hud-val">{activeKnob.value}</strong>
						</div>
						<div class="hud-prev">
							{activeKnob.was ? (
								<>
									<span aria-hidden="true">−</span>
									<span>was {activeKnob.was}</span>
								</>
							) : (
								<span class="hud-saved">{activeKnob.baseline ?? "Saved"}</span>
							)}
						</div>
					</div>
				)}

				<div id="toast" class={`toast ${toast?.kind ?? "ok"}`} role="status" hidden={!toast}>
					<span class="toast-text">{toast?.text}</span>
					<button type="button" class="toast-close" aria-label="Dismiss message" onClick={dismissToast}>
						<Icon name="close" size={14} />
					</button>
				</div>

				{state === "lost" && !remote && (
					<div id="lost" class="banner bad" role="alert">
						<span class="toast-text">
							{snap.midi.message ?? "The amp is not connected any more."} {lostHint(snap.midi.message)}
						</span>
						<button class="btn" type="button" onClick={openStart}>
							Reconnect
						</button>
					</div>
				)}

				<DemoNote />
				<ManualNote />

				{risk && (
					<div id="untested" class="banner bad" role="alert">
						<span class="toast-text">
							{risk} Some values can be wrong. Be careful when you save or import.
						</span>
					</div>
				)}

				<Cards />

				<footer class="foot">
					<span>
						Cata · unofficial editor for the Catalyst amps · tested on the {TESTED.models.join(" and the ")}{" "}
						with firmware {TESTED.firmware} · not from Line 6
					</span>
					<div class="foot-links">
						<button class="linkbtn" type="button" onClick={showWelcome}>
							About and tips
						</button>
						<SourceLink size={18} />
					</div>
				</footer>
			</div>

			<div class="phone-dock">
				<Rail />
			</div>

			<Dialogs />
			<PairDialog />
			<GuestNotice />
			<Celebration />

			<Welcome />
			<Start />
		</>
	);
}
