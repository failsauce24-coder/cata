// Pairing, on screen. On the computer: a button, and a dialog with the QR code, copy helpers, and
// 10-minute countdown. On the phone: scan or type that code, and live connection state.

import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { remote } from "../device.ts";
import {
	inviteNearby,
	type NearRow,
	showPairDialog,
	startPairing,
	stopPairing,
	usePairHost,
} from "../pair/host.ts";
import { PAIR_LINK } from "../pair/remote.ts";
import { qrPath } from "../qr.ts";
import { useCelebration } from "./celebrate.ts";
import { useDialogFocus } from "./focus.ts";
import { Icon } from "./Icon.tsx";
import { toast, useUi } from "./store.ts";

const PAIR_TTL_SEC = 600;

/** The computer's button: pair a phone, or see the paired one. */
export function PairButton() {
	const { state } = usePairHost();
	const { snap } = useUi();
	if (remote) return null;
	if (snap.midi.state !== "connected" && state.kind === "off") return null;
	const paired = state.kind === "paired";
	const away = state.kind === "lost";
	return (
		<button
			id="pair"
			class={`btn pairbtn${paired ? " on" : away ? " away" : ""}`}
			type="button"
			data-tip="Control the amp from another device: a phone, a tablet or a computer."
			onClick={() =>
				state.kind === "off" || state.kind === "error" ? void startPairing() : showPairDialog(true)
			}
		>
			<Icon name="remote" />
			<span class="pt">{paired ? `Remote: ${state.name}` : away ? "Remote away" : "Remote control"}</span>
		</button>
	);
}

function Qr({ text }: { text: string }) {
	const { size, d } = qrPath(text);
	return (
		<svg
			class="qr"
			viewBox={`0 0 ${size} ${size}`}
			role="img"
			aria-label="QR code with the remote link"
			data-link={text}
		>
			<rect width={size} height={size} fill="#fff" />
			<path d={d} fill="#000" shapeRendering="crispEdges" />
		</svg>
	);
}

function WaitingBody({ url, code }: { url: string; code: string }) {
	const [remaining, setRemaining] = useState(PAIR_TTL_SEC);
	const [copied, setCopied] = useState<"code" | "link" | null>(null);

	useEffect(() => {
		setRemaining(PAIR_TTL_SEC);
		const timer = window.setInterval(() => {
			setRemaining((sec) => (sec > 0 ? sec - 1 : 0));
		}, 1000);
		return () => clearInterval(timer);
	}, [code]);

	const copyText = async (kind: "code" | "link", text: string) => {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(kind);
			window.setTimeout(() => setCopied(null), 1800);
		} catch {
			toast("Could not access clipboard.", "bad");
		}
	};

	const mins = Math.floor(remaining / 60);
	const secs = String(remaining % 60).padStart(2, "0");

	return (
		<div class="pairwait">
			<Qr text={url} />
			<div class="pairtext">
				<p>Scan this QR code with the camera of the other device. Or open Cata on it and enter:</p>
				<div class="paircode-row">
					<p class="paircode">
						{code.slice(0, 3)} {code.slice(3)}
					</p>
					<span class="pair-ttl" role="timer" aria-label={`Code expires in ${mins} minutes ${secs} seconds`}>
						{mins}:{secs}
					</span>
				</div>
				<div class="pair-copy-acts">
					<button class="btn" type="button" onClick={() => void copyText("code", code)}>
						<Icon name={copied === "code" ? "check" : "copy"} size={14} />
						<span>{copied === "code" ? "Code copied" : "Copy code"}</span>
					</button>
					<button class="btn" type="button" onClick={() => void copyText("link", url)}>
						<Icon name={copied === "link" ? "check" : "copy"} size={14} />
						<span>{copied === "link" ? "Link copied" : "Copy link"}</span>
					</button>
				</div>
				<ul class="hints">
					<li>Both devices must be on the same Wi-Fi with any VPN turned off.</li>
					<li>Single-use code, valid for 10 minutes. Show it only to your own devices.</li>
				</ul>
			</div>
		</div>
	);
}

/** The devices nearby that show the start sheet of Cata: one click invites one, and its user accepts. */
function NearList({ rows }: { rows: NearRow[] }) {
	return (
		<section class="nearlist" aria-labelledby="near-title">
			<h3 id="near-title">Devices nearby</h3>
			{rows.length === 0 ? (
				<p class="hint">No devices found. Open Cata on the other device, on the same Wi-Fi.</p>
			) : (
				<ul>
					{rows.map((row) => (
						<li key={row.id} data-id={row.id}>
							<span class="nearname">
								<span class="dot" aria-hidden="true" />
								{row.label}
							</span>
							{row.state === "invited" ? (
								<span class="nearstate" role="status">
									Waiting for an answer…
								</span>
							) : (
								<>
									{row.problem ? (
										<span class="nearstate warn">{row.problem}</span>
									) : (
										row.state === "declined" && (
											<span class="nearstate" role="status">
												Declined.
											</span>
										)
									)}
									<button
										class="btn"
										type="button"
										disabled={row.sending}
										aria-label={`Pair ${row.label}`}
										onClick={() => void inviteNearby(row.id)}
									>
										Pair
									</button>
								</>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

/** The computer's dialog: the code, and the paired phone. */
export function PairDialog() {
	const { state, dialog, near } = usePairHost();
	const open = dialog && state.kind !== "off" && !remote;
	const waiting = state.kind === "starting" || state.kind === "waiting";
	const close = () => (waiting || state.kind === "error" ? void stopPairing() : showPairDialog(false));
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, open);

	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") close();
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	});

	if (!open) return null;
	let body: ComponentChildren;
	let title = "Remote control";
	const done = (
		<div class="actions">
			<button class="btn" type="button" onClick={() => void stopPairing()}>
				Stop remote
			</button>
			<button class="apply" type="button" onClick={() => showPairDialog(false)}>
				Done
			</button>
		</div>
	);
	switch (state.kind) {
		case "starting":
			body = <p class="hint">Getting a code…</p>;
			break;
		case "waiting":
			body = (
				<>
					<NearList rows={near} />
					<div class="pairor" aria-hidden="true">
						<span>or scan the code</span>
					</div>
					<WaitingBody url={state.url} code={state.code} />
				</>
			);
			break;
		case "connecting":
			body = <p class="hint">Connecting to {state.name}…</p>;
			break;
		case "paired":
			title = "Remote connected";
			body = (
				<>
					<p>
						<b>{state.name}</b> is connected and has full control of the amp. Keep this tab open.
					</p>
					{done}
				</>
			);
			break;
		case "lost":
			title = "Remote away";
			body = (
				<>
					<p>
						<b>{state.name}</b> lost the connection. It reconnects automatically while this tab stays open.
					</p>
					{done}
				</>
			);
			break;
		case "error":
			title = "The remote did not start";
			body = (
				<>
					<p class="warn">{state.message}</p>
					<div class="actions">
						<button class="apply" type="button" onClick={() => void startPairing()}>
							Try again
						</button>
					</div>
				</>
			);
			break;
	}
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: a click on the dimmed backdrop closes the dialog; Escape and the button do the same
		// biome-ignore lint/a11y/useKeyWithClickEvents: see above
		<div
			class="modal pairmodal"
			onClick={(event) => {
				if (event.target === event.currentTarget) close();
			}}
		>
			<div
				class="sheet pairsheet"
				ref={sheet}
				tabIndex={-1}
				role="dialog"
				aria-modal="true"
				aria-label={title}
			>
				<header>
					<h2>{title}</h2>
					<button class="btn" type="button" onClick={close}>
						{waiting || state.kind === "error" ? "Cancel" : "Close"}
					</button>
				</header>
				<div class="savebody">{body}</div>
			</div>
		</div>
	);
}

// ---- the phone: scan or type the computer's code ----------------------------------------------------

function pairWith(code: string): void {
	if (remote) remote.pairWith(code);
	else location.hash = `pair=${code}`;
}

function codeFrom(text: string): string | null {
	try {
		const url = new URL(text);
		if (url.origin !== location.origin) return null;
		return PAIR_LINK.exec(url.hash)?.[1] ?? null;
	} catch {
		return null;
	}
}

/** Can this browser scan a code inside the page? Chrome on Android can; it needs HTTPS for the camera. */
export const canScan = () => "BarcodeDetector" in window && Boolean(navigator.mediaDevices?.getUserMedia);

function Scanner({ onCode }: { onCode: (code: string) => void }) {
	const video = useRef<HTMLVideoElement>(null);
	const [problem, setProblem] = useState<string | null>(null);
	useEffect(() => {
		let stopped = false;
		let stream: MediaStream | null = null;
		let timer: number | undefined;
		const stop = () => {
			stopped = true;
			clearTimeout(timer);
			for (const track of stream?.getTracks() ?? []) track.stop();
		};
		(async () => {
			try {
				stream = await navigator.mediaDevices.getUserMedia({
					video: { facingMode: { ideal: "environment" } },
					audio: false,
				});
			} catch {
				setProblem("No camera access. Allow the camera for this site, or type the 6 digits.");
				return;
			}
			const element = video.current;
			if (stopped || !element) return stop();
			element.srcObject = stream;
			await element.play().catch(() => undefined);
			const detector = new BarcodeDetector({ formats: ["qr_code"] });
			let other = false;
			const look = async () => {
				if (stopped) return;
				try {
					for (const found of await detector.detect(element)) {
						const code = codeFrom(found.rawValue);
						if (code) {
							stop();
							onCode(code);
							return;
						}
						other = true;
					}
				} catch {
					// not ready yet
				}
				if (other) setProblem("This is not a Cata remote code.");
				timer = window.setTimeout(look, 100);
			};
			void look();
		})();
		return stop;
	}, [onCode]);
	return (
		<div class="scanner">
			<video ref={video} muted playsInline aria-label="Camera" />
			{problem && <p class="warn">{problem}</p>}
		</div>
	);
}

/** Scan the computer's code, or type its six digits. */
export function JoinForm({ intro = true }: { intro?: boolean }) {
	const [code, setCode] = useState("");
	const [scanning, setScanning] = useState(false);
	const ready = /^\d{6}$/.test(code);
	return (
		<div class="pairentry">
			{intro && (
				<p>
					On the main device, open Cata and select “Remote control”. Then scan the QR code, or enter the 6
					digits.
				</p>
			)}
			{scanning ? (
				<Scanner onCode={pairWith} />
			) : (
				canScan() && (
					<button class="apply scanbtn" type="button" onClick={() => setScanning(true)}>
						<Icon name="scan" /> Scan the code
					</button>
				)
			)}
			<form
				class="pairrow"
				onSubmit={(event) => {
					event.preventDefault();
					if (ready) pairWith(code);
				}}
			>
				<input
					type="text"
					inputMode="numeric"
					autocomplete="one-time-code"
					maxLength={7}
					placeholder="123 456"
					aria-label="Code from the main device"
					value={code}
					onInput={(event) => setCode(event.currentTarget.value.replace(/\D/g, "").slice(0, 6))}
				/>
				<button class={ready ? "apply" : "btn"} type="submit" disabled={!ready}>
					Join
				</button>
			</form>
		</div>
	);
}

function PhoneSheet({ title, children }: { title: string; children: ComponentChildren }) {
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, true);
	return (
		<div class="modal pairmodal guest">
			<div
				class="sheet pairsheet"
				ref={sheet}
				tabIndex={-1}
				role="dialog"
				aria-modal="true"
				aria-label={title}
			>
				<header>
					<h2>
						<Icon name="remote" /> {title}
					</h2>
				</header>
				<div class="savebody">{children}</div>
			</div>
		</div>
	);
}

/** On the remote: what the connection to the main device is doing, until it is open. */
export function GuestNotice() {
	useUi();
	if (!remote) return null;
	const link = remote.link;
	if (link.kind === "open") return null;
	const leave = (
		<button class="btn" type="button" onClick={() => void remote?.disconnect()}>
			Use without the main device
		</button>
	);
	let body: ComponentChildren;
	switch (link.kind) {
		case "joining":
		case "connecting":
			body = <p class="hint">Connecting to the main device…</p>;
			break;
		case "reconnecting":
		case "lost":
			body = (
				<>
					<p>Connection lost. Reconnecting automatically…</p>
					<p class="hint">Keep Cata open on the main device.</p>
					<div class="actions">{leave}</div>
				</>
			);
			break;
		case "failed":
			body = (
				<>
					<p class="warn">{link.message}</p>
					{link.retry && (
						<div class="actions">
							<button class="apply" type="button" onClick={() => void remote?.connect()}>
								Try again
							</button>
						</div>
					)}
					<p class="paironce">
						<b>Connect again</b>
					</p>
					<JoinForm />
					<div class="actions">{leave}</div>
				</>
			);
			break;
	}
	return <PhoneSheet title="Remote for the main device">{body}</PhoneSheet>;
}

/** The check mark that says pairing worked. */
export function Celebration() {
	const moment = useCelebration();
	if (!moment) return null;
	return (
		<div class="celebrate" key={moment.id} role="status">
			<div class="celebrate-card">
				<svg viewBox="0 0 52 52" aria-hidden="true">
					<circle class="ring" cx="26" cy="26" r="23" />
					<path class="tick" d="M15 27.5 22.5 35 37.5 19" />
				</svg>
				<p class="celebrate-title">{moment.title}</p>
				{moment.detail && <p class="celebrate-detail">{moment.detail}</p>}
			</div>
		</div>
	);
}
