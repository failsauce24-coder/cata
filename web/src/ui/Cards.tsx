// The control decks: amp, the two effects, noise gate, output and global.
// Desktop arranges them in a proportional 12-column hairline grid (Amp full-width with an inline
// Tone | Boost | Advanced console, FX1 & FX2 paired 6/6, Noise gate 4 / Output & global 8).
// Phone shows one active section at a time switched from the bottom rail, with collapsible model
// pickers so rotary knobs stay immediately reachable above the fold.

import { catalyst60, type Slot } from "cata-core";
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import type { Section } from "../device.ts";
import { Options, PickerButton, Power, Route, TapTempo, Toggle } from "./controls.tsx";
import { effectNamed, modelKey, SECTION, settingList } from "./describe.ts";
import { CATEGORY_CLASS, Icon, type IconName } from "./Icon.tsx";
import { Knob } from "./Knob.tsx";
import { busyLabel, type Key, type PhonePage, setValue, update, useUi, valueAt } from "./store.ts";
import { TIPS } from "./tips.ts";
import { showWelcome } from "./Welcome.tsx";

const CATEGORIES = [...new Set(catalyst60.effects.map((effect) => effect.category))];

function Deck(props: {
	id: PhonePage;
	kind?: string;
	icon: IconName;
	title: string;
	activePage: PhonePage;
	header?: ComponentChildren;
	children: ComponentChildren;
}) {
	const active = props.id === props.activePage;
	return (
		<section
			class={`card ${props.kind ?? ""}${active ? " page-active" : ""}`}
			id={`card-${props.id}`}
			aria-label={props.title}
		>
			<header class="card-head">
				<h2>
					<Icon name={props.icon} />
					{props.title}
				</h2>
				{props.header && <div class="card-actions">{props.header}</div>}
			</header>
			{props.children}
		</section>
	);
}

/** The advanced settings of a section, by kind: knobs, option groups, switches. */
function useSettings(section: Section) {
	const { snap } = useUi();
	const list = settingList(snap, section);
	const key = (name: string): Key => `${section}/${name}`;
	return {
		knobs: list.filter((s) => s.kind === "number").map((s) => <Knob key={s.name} k={key(s.name)} />),
		options: [
			...list
				.filter((s) => s.kind === "choice")
				.map((s) => (
					<Options
						key={s.name}
						k={key(s.name)}
						options={s.options ?? []}
						segmented={(s.options?.length ?? 0) <= 4}
					/>
				)),
			...list.filter((s) => s.kind === "bool").map((s) => <Toggle key={s.name} k={key(s.name)} />),
		],
	};
}

/**
 * All twelve Catalyst amp voices: 6x2 equal-cell roster on desktop; on phones, a compact active-amp
 * bar expands the Bank 1 / Bank 2 2-column picker on demand so the knobs stay right above the fold.
 */
function AmpPicker() {
	const { snap } = useUi();
	const value = valueAt(snap, "amp");
	const selectedIndex = catalyst60.amps.findIndex((a) => a.name === value);
	const selectedAmp = selectedIndex >= 0 ? catalyst60.amps[selectedIndex] : undefined;
	const [bankView, setBankView] = useState<1 | 2>(selectedIndex >= 6 ? 2 : 1);
	const [open, setOpen] = useState(false);

	useEffect(() => {
		if (selectedIndex >= 0) setBankView(selectedIndex >= 6 ? 2 : 1);
	}, [selectedIndex]);

	const activeTip = typeof value === "string" ? TIPS.amps[value] : undefined;

	return (
		<div class={`picker amp-picker${open ? " picker-open" : ""}`} data-bank={bankView}>
			<button type="button" class="picker-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
				<span class="pt-meta">
					<span class="pt-name">{selectedAmp ? selectedAmp.model : "Choose amp"}</span>
					{selectedAmp && <span class="pt-sub">{selectedAmp.name.replace(" 2", "")}</span>}
				</span>
				<span class="pt-act">
					<span>{open ? "Done" : "Change"}</span>
					<Icon name="chevron" size={15} />
				</span>
			</button>
			<div class="picker-body">
				<div class="bank-switch" role="group" aria-label="Amp voice bank">
					<button type="button" aria-pressed={bankView === 1} onClick={() => setBankView(1)}>
						Bank 1 · Classics
					</button>
					<button type="button" aria-pressed={bankView === 2} onClick={() => setBankView(2)}>
						Bank 2 · Boutique
					</button>
				</div>
				<div class="chips amps" role="group" aria-label="Amp">
					{catalyst60.amps.map((amp, i) => (
						<button
							key={amp.name}
							class={`chip${i < 6 ? " bank1" : " bank2"}`}
							type="button"
							aria-pressed={amp.name === value}
							data-tip={TIPS.amps[amp.name]}
							onClick={() => {
								setValue("amp", amp.name);
								setOpen(false);
							}}
						>
							<span class="chip-name">{amp.model}</span>
							<small>{amp.name.replace(" 2", "")}</small>
						</button>
					))}
				</div>
			</div>
			<p class="model-tip">
				{activeTip ?? (value === undefined ? "Connect the amp to read the active voice." : "")}
			</p>
		</div>
	);
}

/** The effect models, a category at a time. The two slots cannot hold the same category. */
function ModelPicker({ slot }: { slot: Slot }) {
	const { snap, browse } = useUi();
	const value = valueAt(snap, modelKey(slot));
	const taken = effectNamed(valueAt(snap, modelKey(slot === "fx1" ? "fx2" : "fx1")))?.category;
	const browsing = browse[slot];
	const fallback =
		slot === "fx2"
			? (CATEGORIES.find((c) => c === "Reverb" && c !== taken) ?? CATEGORIES.find((c) => c !== taken))
			: CATEGORIES.find((c) => c !== taken);
	const category = browsing && browsing !== taken ? browsing : (effectNamed(value)?.category ?? fallback);
	const activeTip = typeof value === "string" ? TIPS.models[value] : undefined;
	const [open, setOpen] = useState(false);
	const shortCategory = category === "Pitch/Filter" ? "Pitch" : category === "Modulation" ? "Mod" : category;

	return (
		<div class={`picker fx-picker${open ? " picker-open" : ""}`}>
			<button type="button" class="picker-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
				<span class="pt-meta">
					<span class="pt-name">{value ? String(value) : "Choose effect"}</span>
					{shortCategory && <span class="pt-sub">{shortCategory}</span>}
				</span>
				<span class="pt-act">
					<span>{open ? "Done" : "Change"}</span>
					<Icon name="chevron" size={15} />
				</span>
			</button>
			<div class="picker-body">
				<div class="tabs" role="tablist" aria-label={`${SECTION[slot]} category`}>
					{CATEGORIES.map((c) => (
						<button
							key={c}
							type="button"
							role="tab"
							class={`tab ${CATEGORY_CLASS[c] ?? ""}`}
							aria-selected={c === category}
							disabled={c === taken}
							data-tip={
								c === taken
									? "The other effect uses this type. The two effects must be of different types."
									: TIPS.cats[c]
							}
							onClick={() => update({ browse: { ...browse, [slot]: c } })}
						>
							<Icon name={CATEGORY_CLASS[c] ?? "sliders"} size={14} />
							<span>{c === "Pitch/Filter" ? "Pitch" : c === "Modulation" ? "Mod" : c}</span>
						</button>
					))}
				</div>
				<div class="chips fx-models" role="group" aria-label={`${SECTION[slot]} model`}>
					{catalyst60.effects
						.filter((effect) => effect.category === category)
						.map((effect) => (
							<button
								key={effect.name}
								class="chip"
								type="button"
								aria-pressed={effect.name === value}
								data-tip={TIPS.models[effect.name]}
								onClick={() => {
									const { [slot]: _, ...rest } = browse;
									update({ browse: rest });
									setValue(modelKey(slot), effect.name);
									setOpen(false);
								}}
							>
								<span class="chip-name">{effect.name}</span>
							</button>
						))}
				</div>
			</div>
			<p class="model-tip">
				{activeTip ?? (value === undefined ? "Connect the amp to read this effect." : "")}
			</p>
		</div>
	);
}

function EffectCard({ slot, activePage }: { slot: Slot; activePage: PhonePage }) {
	const { snap } = useUi();
	const { knobs, options } = useSettings(slot);
	const category = CATEGORY_CLASS[effectNamed(valueAt(snap, modelKey(slot)))?.category ?? ""];
	const totalKnobs = 1 + knobs.length;
	return (
		<Deck
			id={slot}
			kind={`fx ${category ?? ""}`}
			icon={category ?? "sliders"}
			title={SECTION[slot]}
			activePage={activePage}
			header={
				<>
					<Route slot={slot} />
					<Power k={`${slot}On`} name={SECTION[slot]} />
				</>
			}
		>
			<ModelPicker slot={slot} />
			<div class="fxknobs" data-count={totalKnobs}>
				<Knob k={`${slot}Amount`} />
				{knobs}
			</div>
			{options.length > 0 && (
				<div class="fx-opts">
					<span class="fx-opts-label">Options</span>
					<div class="fx-opts-row">{options}</div>
				</div>
			)}
		</Deck>
	);
}

export function Cards() {
	const ui = useUi();
	const { phonePage } = ui;
	const amp = useSettings("amp");
	const [advOpen, setAdvOpen] = useState(false);
	// While the amp loads, reads or saves, a change would be lost: the controls are locked and dimmed.
	const busy = busyLabel(ui) !== null;

	return (
		<main
			id="cards"
			class={`cards${busy ? " busy" : ""}`}
			aria-busy={busy ? "true" : undefined}
			data-needs-amp
		>
			<Deck id="amp" kind="amp" icon="amp" title="Amp" activePage={phonePage}>
				<AmpPicker />
				<div class="amp-console">
					<div class="subsec tone-sec">
						<div class="subsec-head">
							<h3>
								<Icon name="sliders" size={14} />
								Tone &amp; volume
							</h3>
						</div>
						<div class="knobs eq-knobs">
							<Knob k="gain" />
							<Knob k="bass" />
							<Knob k="mid" />
							<Knob k="treble" />
							<Knob k="presence" />
							<Knob k="channelVolume" />
						</div>
					</div>
					<div class="subsec boost-sec">
						<div class="subsec-head">
							<h3>
								<Icon name="boost" size={14} />
								Boost
							</h3>
							<div class="thumb-slot">
								<Power k="boostOn" name="Boost" />
							</div>
						</div>
						<div class="knobs boost-knobs">
							<Knob k="boostLevel" />
						</div>
					</div>
					<div class={`subsec adv-sec${advOpen ? " open" : ""}`}>
						<div class="subsec-head">
							<h3>
								<Icon name="sliders" size={14} />
								Advanced amp
							</h3>
							<div class="subsec-actions">
								<div class="adv-opt">{amp.options}</div>
								<button
									type="button"
									class="adv-toggle"
									aria-expanded={advOpen}
									onClick={() => setAdvOpen((v) => !v)}
								>
									<span>{advOpen ? "Hide" : "Show"}</span>
									<Icon name="chevron" size={14} />
								</button>
							</div>
						</div>
						<div class="knobs adv-knobs adv-body">{amp.knobs}</div>
					</div>
				</div>
			</Deck>
			<EffectCard slot="fx1" activePage={phonePage} />
			<EffectCard slot="fx2" activePage={phonePage} />
			<Deck
				id="gate"
				icon="gate"
				title="Noise gate"
				activePage={phonePage}
				header={<Power k="gateOn" name="Noise gate" />}
			>
				<div class="knobs gate-knobs">
					<Knob k="gateThreshold" />
					<Knob k="gateDecay" />
				</div>
				<p class="note">
					Mutes hum and hiss below the threshold. Decay controls how smoothly the gate closes between notes.
				</p>
			</Deck>
			<Deck id="out" kind="half" icon="out" title="Output and global" activePage={phonePage}>
				<div class="out-grid">
					<div class="subsec out-direct">
						<div class="subsec-head">
							<h3>
								<Icon name="cab" size={14} />
								Direct out
							</h3>
							<div class="thumb-slot">
								<Toggle k="global/CabMicEnable" label="Cab + mic" />
							</div>
						</div>
						<div class="pick-stack">
							<PickerButton k="cabinet" options={catalyst60.cabinets} label="Cabinet" />
							<PickerButton k="mic" options={catalyst60.mics} label="Mic" />
						</div>
						<p class="note">
							Cabinet and mic apply to the direct out, headphones, and USB output, leaving the amp speaker
							dry.
						</p>
					</div>
					<div class="subsec out-global">
						<div class="subsec-head">
							<h3>
								<Icon name="sliders" size={14} />
								Global &amp; routing
							</h3>
							<TapTempo />
						</div>
						<div class="global-body">
							<Knob k="global/Tempo" />
							<div class="switch-stack">
								<Toggle k="global/VolumePedalPost" />
								<Toggle k="fxLoop" defaultOn />
							</div>
						</div>
					</div>
				</div>
				<p class="note phone-only">
					<button class="linkbtn" type="button" onClick={showWelcome}>
						About Cata and tips
					</button>
				</p>
			</Deck>
		</main>
	);
}
