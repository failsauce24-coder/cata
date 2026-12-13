// The first thing a new visitor sees: what this is, what it is not, and what to know before touching
// the amp. "Don't show this again" keeps it closed in this browser; the footer and Presets drawer open it again.

import { TESTED } from "cata-core";
import { useEffect, useRef, useState } from "preact/hooks";
import { remote } from "../device.ts";
import { useDialogFocus } from "./focus.ts";
import { Icon } from "./Icon.tsx";
import { SOURCE_URL } from "./SourceLink.tsx";

const SEEN_KEY = "cata.welcome.seen";

function seen(): boolean {
	try {
		return localStorage.getItem(SEEN_KEY) === "1";
	} catch {
		return false;
	}
}

let open = !seen() && !remote; // a remote opened from a link goes straight to its job
const listeners = new Set<() => void>();

export function showWelcome(): void {
	open = true;
	for (const listener of listeners) listener();
}

/** Is the welcome showing? The start sheet waits for it. */
export const welcomeShowing = () => open;

function close(keepClosed: boolean): void {
	open = false;
	window.dispatchEvent(new Event("cata:welcome-closed"));
	try {
		if (keepClosed) localStorage.setItem(SEEN_KEY, "1");
	} catch {
		// then it shows again next time
	}
	for (const listener of listeners) listener();
}

export function Welcome() {
	const [, redraw] = useState(0);
	const [never, setNever] = useState(seen());
	const sheet = useRef<HTMLDivElement>(null);
	useDialogFocus(sheet, open);

	useEffect(() => {
		const listener = () => redraw((n) => n + 1);
		listeners.add(listener);
		return () => void listeners.delete(listener);
	}, []);
	useEffect(() => {
		if (!open) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") close(never);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [never]);

	if (!open) return null;
	return (
		<div class="modal welcome">
			<div
				class="sheet welcomesheet"
				ref={sheet}
				tabIndex={-1}
				role="dialog"
				aria-modal="true"
				aria-labelledby="welcome-title"
			>
				<header>
					<h2 id="welcome-title">
						<img src="/icon.svg" alt="" width="34" height="34" />
						Welcome to Cata
					</h2>
				</header>
				<div class="savebody">
					<p class="lead">
						Browser editor for the Line 6 Catalyst 60 and Catalyst 100. Connect over USB to edit every
						control, effect, and saved preset, and use a phone or another device as a remote.
					</p>
					<ul class="welcome-list">
						<li>
							<Icon name="preset" />
							<span>
								<b>Unofficial.</b> Line 6 and Yamaha Guitar Group did not make this app and do not support it.
								Line 6 and Catalyst are their trademarks.
							</span>
						</li>
						<li>
							<Icon name="amp" />
							<span>
								<b>
									Tested on the {TESTED.models.join(" and the ")} with firmware {TESTED.firmware}.
								</b>{" "}
								The Catalyst 200 should work too, but nobody has tested it. With other firmware, some values
								can be wrong. The app warns you when this applies.
							</span>
						</li>
						<li>
							<Icon name="save" />
							<span>
								<b>Use at your own risk.</b> Edits stay as drafts until you save them to the amp. Make a
								backup first via Presets → “Export all”.
							</span>
						</li>
						<li>
							<Icon name="read" />
							<span>
								<b>One editor at a time.</b> Close Catalyst Edit before connecting, and disconnect here before
								opening Catalyst Edit.
							</span>
						</li>
						<li>
							<Icon name="sliders" />
							<span>
								<b>Knobs.</b> Drag up or right to turn up, down or left to turn down — directly on touch
								screens too. Tap any value to step or type a number.
							</span>
						</li>
						<li>
							<Icon name="remote" />
							<span>
								<b>Remote.</b> Select “Remote control” on the device with the amp, then scan the QR code or
								enter the 6 digits on the same Wi-Fi (VPN off).
							</span>
						</li>
					</ul>
					<p class="welcome-credit">
						Version {__APP_VERSION__}. To report a problem or suggest an idea, go to{" "}
						<a href={SOURCE_URL} target="_blank" rel="noopener" data-no-autofocus>
							Cata on GitHub
						</a>
						.
					</p>
					<div class="welcome-foot">
						<label class="check">
							<input type="checkbox" checked={never} onChange={(e) => setNever(e.currentTarget.checked)} />
							Don't show this again
						</label>
						<button class="apply" type="button" onClick={() => close(never)}>
							Got it
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
