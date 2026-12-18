// The controls other than knobs: switches, option groups, tap tempo, and list pickers.

import type { Slot } from "cata-core";
import { useRef, useState } from "preact/hooks";
import { fullLabel, SECTION, spec, tip } from "./describe.ts";
import { Icon } from "./Icon.tsx";
import { type Key, savedValue, setValue, update, useUi, valueAt } from "./store.ts";

const checked = (value: unknown) => (value === undefined ? "mixed" : Boolean(value));

/** An on/off switch. */
export function Toggle({ k, label, defaultOn = false }: { k: Key; label?: string; defaultOn?: boolean }) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	const shownValue = value ?? defaultOn;
	return (
		<button
			class={`tog${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			role="switch"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-checked={checked(shownValue)}
			aria-label={fullLabel(snap, k)}
			onClick={() => setValue(k, !shownValue)}
		>
			<span class="tl">{label ?? spec(snap, k).label}</span>
			<span class="track" aria-hidden="true">
				<span class="thumb" />
			</span>
		</button>
	);
}

/** More options than fit in a row: a button that shows the chosen one and opens the whole list. */
const LONG_LIST = 8;

/** A few options side by side (`segmented`), a row of chips when there are more, or a list to open. */
export function Options({
	k,
	options,
	segmented,
}: {
	k: Key;
	options: readonly string[];
	segmented: boolean;
}) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	if (options.length > LONG_LIST) {
		const label = spec(snap, k).label;
		return (
			<button
				class={`pick${savedValue(ui, k) === undefined ? "" : " changed"}`}
				type="button"
				data-key={k}
				data-tip={tip(snap, k)}
				aria-haspopup="dialog"
				aria-label={`${fullLabel(snap, k)}: ${options[Number(value)] ?? "not known"}. Change.`}
				onClick={() => update({ picker: { key: k, options, label } })}
			>
				<span class="cap">{label}</span>
				<b>{options[Number(value)] ?? "?"}</b>
				<span class="caret" aria-hidden="true">
					<Icon name="chevron" size={14} />
				</span>
			</button>
		);
	}
	return (
		<div class="field" data-tip={tip(snap, k)}>
			<span class="cap">{spec(snap, k).label}</span>
			<div
				class={`${segmented ? "seg" : "chips"}${savedValue(ui, k) === undefined ? "" : " changed"}`}
				role="group"
				aria-label={fullLabel(snap, k)}
			>
				{options.map((text, index) => (
					<button
						key={text}
						class={segmented ? undefined : "chip"}
						type="button"
						aria-pressed={index === value}
						onClick={() => setValue(k, index)}
					>
						{text}
					</button>
				))}
			</div>
		</div>
	);
}

/** Shows the chosen cabinet or mic; opens the full list. */
export function PickerButton({
	k,
	options,
	label,
}: {
	k: "cabinet" | "mic";
	options: readonly string[];
	label: string;
}) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	return (
		<button
			class={`pick${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-haspopup="dialog"
			aria-label={`${fullLabel(snap, k)}: ${value ?? "not known"}. Change.`}
			onClick={() => update({ picker: { key: k, options, label } })}
		>
			<Icon name={k === "mic" ? "mic" : "cab"} />
			<span class="cap">{label}</span>
			<b>{value === undefined ? "?" : String(value)}</b>
			<span class="caret" aria-hidden="true">
				<Icon name="chevron" size={14} />
			</span>
		</button>
	);
}

/** Where the effect sits: before or after the amp, swapped in one tap. */
export function Route({ slot }: { slot: Slot }) {
	const ui = useUi();
	const { snap } = ui;
	const k = slot === "fx1" ? "fx1Post" : "fx2Post";
	const post = valueAt(snap, k);
	const where = post === undefined ? "at an unknown position" : post ? "after the amp" : "before the amp";
	return (
		<button
			class={`route${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-label={`${SECTION[slot]} is ${where}. Tap to swap.`}
			onClick={() => setValue(k, !post)}
		>
			<span class="rl">{post === undefined ? "Position ?" : post ? "Post-amp" : "Pre-amp"}</span>
		</button>
	);
}

/** Clean flat bypass switch used consistently across desktop headers and the mobile thumb bar. */
export function Power({ k, name }: { k: Key; name?: string }) {
	const ui = useUi();
	const { snap } = ui;
	const value = valueAt(snap, k);
	return (
		<button
			class={`power${savedValue(ui, k) === undefined ? "" : " changed"}`}
			type="button"
			role="switch"
			data-key={k}
			data-tip={tip(snap, k)}
			aria-checked={checked(value)}
			aria-label={fullLabel(snap, k)}
			onClick={() => setValue(k, !value)}
		>
			<span class="pdot" aria-hidden="true" />
			{name && <span class="pname">{name}</span>}
			<span>{value === undefined ? "?" : value ? "On" : "Off"}</span>
		</button>
	);
}

/** Before or after the amp, both shown, the current one picked. */
export function Position({ slot }: { slot: Slot }) {
	const ui = useUi();
	const { snap } = ui;
	const k = slot === "fx1" ? "fx1Post" : "fx2Post";
	const post = valueAt(snap, k);
	const changed = savedValue(ui, k) !== undefined;
	return (
		<div class={`position${changed ? " changed" : ""}`} role="group" aria-label={`${SECTION[slot]} position`}>
			{[false, true].map((after) => (
				<button
					key={String(after)}
					type="button"
					aria-pressed={post === after}
					onClick={() => setValue(k, after)}
				>
					{after ? "After amp" : "Before amp"}
				</button>
			))}
		</div>
	);
}

/** Tap in rhythm to set the amp's global tempo in BPM. */
export function TapTempo({ compact = false }: { compact?: boolean }) {
	const { snap } = useUi();
	const taps = useRef<number[]>([]);
	const [pulse, setPulse] = useState(false);
	const current = valueAt(snap, "global/Tempo");
	const s = spec(snap, "global/Tempo");

	const onTap = () => {
		const now = performance.now();
		const recent = taps.current.filter((t) => now - t < 2500);
		recent.push(now);
		taps.current = recent.slice(-5);
		setPulse(true);
		window.setTimeout(() => setPulse(false), 140);
		if (recent.length < 2) return;
		const intervals: number[] = [];
		for (let i = 1; i < recent.length; i++) {
			const prev = recent[i - 1];
			const curr = recent[i];
			if (prev !== undefined && curr !== undefined) intervals.push(curr - prev);
		}
		const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
		if (avg <= 0) return;
		const bpm = Math.max(s.min, Math.min(s.max, Math.round(60_000 / avg)));
		setValue("global/Tempo", bpm);
	};

	return (
		<button
			type="button"
			class={`btn tapbtn${compact ? " compact" : ""}${pulse ? " pulsed" : ""}`}
			data-tip="Tap in time with the song to set delay and modulation tempo."
			aria-label={typeof current === "number" ? `Tap tempo (currently ${current} BPM)` : "Tap tempo"}
			onClick={onTap}
		>
			<Icon name="tap" size={15} />
			<span>{compact && typeof current === "number" ? `Tap · ${current}` : "Tap tempo"}</span>
		</button>
	);
}
