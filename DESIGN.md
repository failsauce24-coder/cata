---
name: Cata
description: Mineral-neutral studio track-sheet control console and node-and-connector signal chain for the Line 6 Catalyst amps.
colors:
  bg: "#f6f7f9"
  rail: "#eceff4"
  panel: "#ffffff"
  panel-2: "#f1f4f8"
  ink: "#111827"
  ink-2: "#334155"
  muted: "#4b5563"
  line: "#d4dce6"
  line-subtle: "#e5eaf1"
  track: "#cbd5e1"
  cap: "#f1f5f9"
  cap-stroke: "#cbd5e1"
  accent: "#1d4ed8"
  accent-soft: "#eff6ff"
  accent-ink: "#ffffff"
  on: "#047857"
  on-soft: "#ecfdf5"
  on-ink: "#ffffff"
  change: "#9a3412"
  change-bg: "#fff7ed"
  change-border: "#fdba74"
  bad: "#b91c1c"
  bad-bg: "#fef2f2"
  bad-ink: "#ffffff"
  amp: "#334155"
  delay: "#047857"
  mod: "#1d4ed8"
  pitch: "#6d28d9"
  reverb: "#c2410c"
  gate: "#475569"
  out: "#334155"
  backdrop: "rgba(15, 23, 42, 0.48)"
  brand-bolt: "#3b82f6"
  bg-dark: "#0e1116"
  rail-dark: "#131720"
  panel-dark: "#151922"
  panel-2-dark: "#1c222e"
  ink-dark: "#f3f4f6"
  ink-2-dark: "#cbd5e1"
  muted-dark: "#9ca3af"
  line-dark: "#273041"
  line-subtle-dark: "#1e2533"
  track-dark: "#334155"
  cap-dark: "#1c222e"
  cap-stroke-dark: "#3b475c"
  accent-dark: "#60a5fa"
  accent-soft-dark: "#172554"
  accent-ink-dark: "#0b1629"
  on-dark: "#34d399"
  on-soft-dark: "#064e3b"
  on-ink-dark: "#042f2e"
  change-dark: "#fbbf24"
  change-bg-dark: "#291e0b"
  change-border-dark: "#92400e"
  bad-dark: "#f87171"
  bad-bg-dark: "#2c1416"
  bad-ink-dark: "#0b1629"
  amp-dark: "#cbd5e1"
  delay-dark: "#34d399"
  mod-dark: "#60a5fa"
  pitch-dark: "#c084fc"
  reverb-dark: "#fb923c"
  gate-dark: "#94a3b8"
  out-dark: "#cbd5e1"
  backdrop-dark: "rgba(5, 8, 13, 0.72)"
typography:
  display:
    fontFamily: 'ui-monospace, "Cascadia Mono", "SFMono-Regular", Menlo, Consolas, monospace'
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: '"tnum" 1'
  headline:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'
    fontSize: "17.5px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  subtitle:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  control:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'
    fontSize: "13.5px"
    fontWeight: 600
    lineHeight: 1.35
  mono-value:
    fontFamily: 'ui-monospace, "Cascadia Mono", "SFMono-Regular", Menlo, Consolas, monospace'
    fontSize: "13.5px"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: '"tnum" 1'
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif'
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  xs: "5px"
  sm: "6px"
  md: "7px"
  lg: "8px"
  xl: "12px"
  pill: "999px"
  full: "50%"
spacing:
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "18px"
  2xl: "24px"
  rail-default: "284px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 13px"
    height: "38px"
  button-secondary-hover:
    backgroundColor: "{colors.panel-2}"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.bad-bg}"
    textColor: "{colors.bad}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 13px"
    height: "38px"
  button-connect:
    backgroundColor: "{colors.on}"
    textColor: "{colors.on-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 13px"
    height: "38px"
  button-connected:
    backgroundColor: "{colors.on-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 13px"
    height: "38px"
  power-off:
    backgroundColor: "{colors.panel-2}"
    textColor: "{colors.muted}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "5px 12px"
    height: "36px"
  power-on:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "5px 12px"
    height: "36px"
  chip:
    backgroundColor: "{colors.panel-2}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 11px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 11px"
    height: "44px"
  chip-fx-selected:
    backgroundColor: "{colors.mod}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "8px 11px"
    height: "44px"
  chain-node:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 11px 6px 9px"
    height: "44px"
  chain-node-main:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "6px 11px 6px 9px"
    height: "44px"
  chain-node-off:
    backgroundColor: "{colors.panel-2}"
    textColor: "{colors.muted}"
  readout:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    rounded: "{rounded.lg}"
    padding: "6px 14px"
    height: "50px"
  readout-changed:
    backgroundColor: "{colors.change-bg}"
    textColor: "{colors.change}"
    typography: "{typography.display}"
    rounded: "{rounded.lg}"
    padding: "6px 14px"
    height: "50px"
  knob-tile:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.mono-value}"
    rounded: "{rounded.lg}"
    padding: "8px 6px"
    width: "92px"
  knob-hud:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bg}"
    typography: "{typography.mono-value}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  preset-row:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "4px 10px"
    height: "32px"
  preset-row-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "4px 10px"
    height: "32px"
  rail-stop-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "4px 2px"
    height: "44px"
  input:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "42px"
  deck:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    padding: "20px 24px 24px"
  modal-sheet:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    width: "480px"
---

# Design System: Cata

## Overview

**Creative North Star: "The Studio Track Sheet"**

Cata is a calm, razor-clear studio track-sheet control console paired with a live node-and-connector signal chain ribbon. Built for Line 6 Catalyst guitarists who sculpt tones on a desktop USB rig in daylight and tweak presets one-handed on a paired phone in dim rehearsal rooms, the interface prioritizes direct manipulation, immediate visual scanning, and trustworthy hardware flash diffs over decorative spectacle.

The visual world refuses two opposite clichés: skeuomorphic VST3/physical-amp hardware cosplay (no brushed aluminum, faux 3D screws, leather tolex, chrome bezels, or stompbox switches) and generic warm-stone SaaS card stacks. Instead, cool mineral-neutral architectural planes sit flush against one another behind crisp `1px` hairlines with zero nested rounded cards, reserving saturated color strictly for focus, live connection state, hardware-faithful Catalyst effect categories, and amber unsaved-draft indicators.

Every surface, control, and readout maintains WCAG 2.1 AA contrast across both Light (daylight studio) and Dark (low-glare rehearsal) themes while keeping zero external CDN or font dependencies. Motion stays disciplined and immediate on a single exponential ease-out curve (`cubic-bezier(0.16, 1, 0.3, 1)`), with zero spring overshoot or bounce.

**Key Characteristics:**
- Cool mineral-neutral architectural planes divided by `1px` hairlines — zero nested rounded cards.
- Live node-and-connector signal chain ribbon (`Gate ─ [Pre FX] ─ Boost ─ Amp ─ [Post FX] │ Direct Out`) synchronized with section jump and bypass state.
- Flat calibrated `72×72` vector rotary dials with direct drag (zero hold delay), elevated thumb-safe floating value HUD, inline `−`/`+`/numeric editor, and one-tap saved-value revert.
- Dual-scene parity: push/resizable desktop preset rail and 2-column hairline deck grid paired with a single-deck phone workspace and fixed bottom thumb dock.
- Hardware-faithful Catalyst FX color coding tuned to ≥4.5:1 contrast in both Light and Dark themes, paired with exclusive amber unsaved-draft signaling.
- Zero external font/CDN footprint using native OS sans-serif and `tabular-nums` monospace stacks plus custom `24×24` geometric stroke icons.

## Colors

A disciplined cool mineral-neutral palette supports crisp daylight studio clarity and low-glare dark rehearsal legibility, reserving chroma for surgical cobalt interaction, emerald live connection, amber unsaved diffs, crimson faults, and the four Catalyst FX categories.

### Primary
- **Surgical Cobalt** (`--accent`: `#1d4ed8` light / `#60a5fa` dark): Primary action buttons (`.apply`), `:focus-visible` focus rings (`2px` outline), active preset and amp voice highlights, Amp signal-chain node border, link buttons, and checkbox accents.
- **Cobalt Wash** (`--accent-soft`: `#eff6ff` light / `#172554` dark): Selected amp chip fill, Amp signal-chain node fill (`.cnode.main`), active preset rail row, active phone rail stop, active knob drag backdrop, and text selection tint.
- **Cobalt Ink** (`--accent-ink`: `#ffffff` light / `#0b1629` dark): High-contrast foreground text on solid `--accent` and dark-mode active FX fills (`6.70:1` light, `7.11:1` dark).
- **Brand Bolt Cobalt** (`#3b82f6` in `public/icon.svg`): Lightning bolt emblem inside the `#0e1116` rounded-square app icon framed by `#e5eaf1` hexagon linework.

### Secondary
- **Signal Emerald** (`--on`: `#047857` light / `#34d399` dark; `--on-soft`: `#ecfdf5` / `#064e3b`; `--on-ink`: `#ffffff` / `#042f2e`): Connect CTA button, live hardware connection status dot and button wash, active toggle tracks, Manual (`M`) readout channel accent, diff `+` new values, Tested firmware badges, and pairing celebration checkmarks.
- **Burnt / Luminous Amber** (`--change`: `#9a3412` light / `#fbbf24` dark; `--change-bg`: `#fff7ed` / `#291e0b`; `--change-border`: `#fdba74` / `#92400e`): Reserved exclusively for unsaved draft diffs and cautionary notices — changed preset readout, edited preset dots in the rail, modified knob arcs/pointers/values/`was` revert buttons, changed switch rings, Phone Away status, and hardware overwrite warnings (`6.88:1` light, `9.79:1` dark).
- **Fault Crimson** (`--bad`: `#b91c1c` light / `#f87171` dark; `--bad-bg`: `#fef2f2` / `#2c1416`): Destructive buttons (`.btn.danger`), disconnect hover warnings, error/untested banners, and diff `−` previous values.
- **Catalyst FX & Section Category Tokens** (bound locally via `--c` on section cards, tabs, arcs, power switches, and signal-chain icon badges):
  - **Delay Emerald** (`--delay`: `#047857` light / `#34d399` dark): Delay category tabs, selected model chips, knob arcs, active bypass switches, and signal-chain icon badges (`5.48:1` light / `9.15:1` dark on `--panel`).
  - **Modulation Cobalt** (`--mod`: `#1d4ed8` light / `#60a5fa` dark): Modulation category controls (`6.70:1` light / `6.92:1` dark on `--panel`).
  - **Pitch Violet** (`--pitch`: `#6d28d9` light / `#c084fc` dark): Pitch/Filter category controls (`7.10:1` light / `6.66:1` dark on `--panel`).
  - **Reverb Terracotta** (`--reverb`: `#c2410c` light / `#fb923c` dark): Reverb category controls and Channel `B` readout letter (`5.18:1` light / `7.77:1` dark on `--panel`).
  - **Slate Amp / Gate / Direct Out** (`--amp`: `#334155` / `#cbd5e1`; `--gate`: `#475569` / `#94a3b8`; `--out`: `#334155` / `#cbd5e1`): Neutral metallic-slate identity for non-FX signal path stages.

### Neutral
- **Canvas Mist / Obsidian Stage** (`--bg`: `#f6f7f9` light / `#0e1116` dark): Document background, deck-bar backdrop, footer surface, browser `theme-color`, and inverted text on `--ink` tooltips/HUD.
- **Tinted Slate Rail** (`--rail`: `#eceff4` light / `#131720` dark): Left preset sidebar plane, distinctly tinted one tonal step away from the workspace panel.
- **Studio Panel** (`--panel`: `#ffffff` light / `#151922` dark): Primary control decks, sticky utility top bar, modal dialog sheets, active segmented buttons, and interactive signal-chain nodes.
- **Mineral Well** (`--panel-2`: `#f1f4f8` light / `#1c222e` dark): Recessed segmented tracks, inactive amp/effect chips, bypass-off buttons, bypassed chain nodes, secondary button hover, and modal headers.
- **Carbon / Stage Ink** (`--ink`: `#111827` light / `#f3f4f6` dark): Primary body copy, headings, knob value readouts and pointers, and inverted background for tooltips and the floating knob HUD (`17.74:1` light / `15.98:1` dark on `--panel`).
- **Graphite / Silver Muted** (`--muted`: `#4b5563` light / `#9ca3af` dark): Secondary labels, musical parameter tips, inactive tabs, chain captions, and preset slot numbers (`7.56:1` light / `6.93:1` dark on `--panel`).
- **Architectural Hairline** (`--line`: `#d4dce6` light / `#273041` dark): Primary `1px` borders dividing the preset rail, top bar, deck bar, 2-column grid decks, buttons, chips, and modal sheets.
- **Subtle Hairline** (`--line-subtle`: `#e5eaf1` light / `#1e2533` dark): Internal `1px` dividers under `.card-head`, above `.subpanels`/`.subsec`, and between diff rows.
- **Calibrated Track & Dial Cap** (`--track`: `#cbd5e1` / `#334155`; `--cap`: `#f8fafc` / `#1c222e`; `--cap-stroke`: `#cbd5e1` / `#3b475c`): Unfilled knob arc tracks, switch-off tracks, and flat rotary dial center caps.
- **Modal & Drawer Scrim** (`--backdrop`: `rgba(15, 23, 42, 0.48)` light / `rgba(5, 8, 13, 0.72)` dark): Scrim behind modal sheets, pairing celebration overlay, and the mobile/tablet overlay preset drawer (`.side-scrim` at `z-index: 45`).

### Named Rules
**The Hardware-Faithful FX Coding Rule.** Effect category colors strictly mirror the Catalyst 60 hardware chart — Delay green, Modulation blue, Pitch/Filter violet, Reverb orange — tuned to ≥4.5:1 contrast against `--panel` in both themes and scoped via the local `--c` custom property so every tab, active chip, knob arc, bypass switch, and signal-chain `.cicon` badge updates cohesively.

**The Amber Diff Exclusivity Rule.** `--change` (`#9a3412` light / `#fbbf24` dark) and its soft wash (`--change-bg` / `--change-border`) are reserved exclusively for unsaved draft divergence from amp flash and hardware overwrite cautions. Never use amber for decorative badges or general primary actions.

**The Full-Contrast Offline Text Rule.** When disconnected from the amp (`body.offline`), dim only the vector rotary dial graphics (`.kdial` at `opacity: 0.52`) and shift inactive sidebar controls to `--muted`; never drop whole decks or text labels below WCAG AA contrast.

## Typography

**Display / Readout Font:** `ui-monospace, "Cascadia Mono", "SFMono-Regular", Menlo, Consolas, monospace` (`--font-mono`)
**Body / UI Font:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, system-ui, sans-serif` (`--font-sans`)
**Label / Value Mono Font:** `--font-mono` with `font-variant-numeric: tabular-nums`

**Character:** Zero external web-font requests keep Cata install-free and instant offline. Native geometric/humanist OS sans handles calm, readable musical labels and headings, while `tabular-nums` monospace anchors every numeric readout (`2A`, `BPM`, `dB`, `ms`, `was` diffs, and 6-digit pairing codes) so live knob sweeps never jitter horizontally.

### Hierarchy
- **Display / Numeric Readout** (700, `28px` / `22px` phone readout, line-height `1`, `-0.02em` readout / `0.08em` pairing code, `--font-mono` `tabular-nums`): Active amp bank/channel readout (`.readout .lcd`) and 6-digit pairing display (`.paircode`).
- **Headline** (700, `19px` desktop / `20px` phone `.card-head h2`, line-height `1.25`, `-0.02em`, `--font-sans`): Brand wordmark (`.logo`) and modal dialog titles (`.sheet > header h2`).
- **Title** (700, `18px`, line-height `1.3`, `-0.015em`, `--font-sans`): Main workspace deck headers (`.card-head h2`: Amp, Effect 1, Effect 2, Noise gate, Output and global).
- **Subtitle** (700, `15px`–`15.5px`, line-height `1.35`, `-0.01em`, `--font-sans`): Preset rail heading (`.side-head h2`), Start sheet column headings (`.halfhead h3`), and celebration title (`16px`).
- **Body** (400, `14px`, line-height `1.45`, `--font-sans`): Base document typography, dialog copy (`.lead` `14.5px`, max `62ch`), and picker list items.
- **Control** (600, `13px`, line-height `1.35`, `--font-sans`): Buttons (`.btn`, `.apply` `13.5px`), amp/effect chips, toggle switches, preset rows, notes (`.note`, max `66ch`), and musical model tips (`.model-tip` `12.5px`, max `70ch`).
- **Mono Value** (700, `13px` / `15px` HUD / `12px–12.5px` slots & diffs, line-height `1.2`, `--font-mono` `tabular-nums`): Rotary knob values (`.kv`, `.kv-in`), floating HUD values (`.hud-val`), diff table old/new readings (`.dwas`, `.dnow`), preset slot codes (`1A–6B`, `M`), and pairing TTL timer.
- **Label** (600–700, `11.5px`–`12.5px`, line-height `1.2`, `--font-sans` or `--font-mono`): Signal-chain node titles (`.ck`), readout captions (`.rcap`, `.rtap`), amp chip subtitles (`.chip small`), knob labels (`.kl` `12.5px`), subsection heads (`.subsec h3` `13px`), phone bottom rail labels (`.rail .word`), status tags (`.tag`), and knob `was` revert buttons (`11.5px` mono).

### Named Rules
**The Tabular Numerals Rule.** Every live parameter readout, bank/channel code, preset slot badge, pairing code, countdown timer, and diff value must render in `--font-mono` with `font-variant-numeric: tabular-nums` so numbers align vertically and never shift layout width during rapid MIDI drags.

**The 11.5px Functional Floor Rule.** No functional label, caption, badge, or secondary readout drops below `11.5px` (`--muted` or higher contrast), preserving glanceability across desktop monitors and dim-room phone screens.

## Layout

Cata uses a flush architectural Studio Track Sheet grid that adapts across four observed responsive breakpoints rather than floating cards over an empty page background.

- **Desktop Shell (`≥ 1000px`)**:
  - **Left Preset Rail (`.side`)**: Fixed tinted column (`width: var(--side-w)`, default `284px`, user-resizable `240px–640px` via `#side-grip` pointer drag or `ArrowLeft`/`ArrowRight` in `16px` steps, persisted in `localStorage`, `padding: 12px 12px 14px`, `gap: 10px`) separated by `1px solid var(--line)`. Preset rows sit at `40px` desktop (`48px` phone) with `4px` (`5px` phone) gaps, `14.5px` (`15.5px` phone) names, `36×36px` (`44×44px` phone) action buttons, and a bottom divider beneath `M Manual`. When open (`body.side-open`), `.workspace` shifts with `margin-left: var(--side-w)` over `0.2s var(--ease)` and the redundant `#presets` top-bar toggle hides automatically.
  - **Sticky Utility Top Bar (`.top`)**: Full workspace width, `min-height: 50px`, `6px 18px` padding, `1px` bottom border. Left holds brand mark (`Cata`, plus Presets toggle when the sidebar is closed); right holds permanently mounted Undo (disabled when stack is empty so buttons never shift), desktop Tap Tempo (`min-width: 98px`), Light/Dark theme toggle, Pair Phone, Read from Amp, and Connection status button.
  - **Deck Bar (`.deck-bar`)**: Sticky below the top bar (`top: var(--top-h)`, measured from `.top` with a ResizeObserver; static at `≤ 560px`). Horizontal strip (`padding: 8px 18px`, `gap: 12px`, `--bg` surface, `1px` bottom border) pairing the fixed-width `Readout` (`min-width: 176px`, `min-height: 44px`) on the left with the single-row `Chain` ribbon (`Gate ─ [Pre FX] ─ Boost ─ Amp ─ [Post FX]` plus the parallel Direct Out after a `1px` hairline divider on the right, using stable per-node `min-width`s and `tabular-nums` so live parameter drags never jitter neighboring nodes).
  - **Proportional 12-Column Hairline Deck Grid (`.cards`)**: `grid-template-columns: repeat(12, minmax(0, 1fr))` on `--panel` with compact `14px 18px 16px` padding per `.card`. `#card-amp` spans all 12 columns (`grid-column: 1 / -1`) with a `6×2` amp voice grid above an inline 3-zone `.amp-console` (`Tone & volume` 6 knobs `|` `Boost` + header `<Power>` + Level `|` `Advanced amp` + header `Hum` switch + Sag/Bias/Bias X; wraps cleanly below `1240px`). Row 2 pairs `#card-fx1` (`span 6`) and `#card-fx2` (`span 6`) with count-matched `.fxknobs` grids (`data-count` 2–8 so 6 knobs fit cleanly in 1 row at `> 1380px` or 3×2 below `1380px`, never 5+1 orphans) and bottom-anchored `.fx-opts`. Row 3 allocates natural proportions: `#card-gate` (`span 4`) beside `#card-out` (`span 8`, split into `Direct out` with header `Cab + mic` toggle + aligned Cabinet/Mic pickers beside `Global & routing` with header `Tap tempo`, `Tempo` dial, and aligned `.switch-stack`).
- **Mid Desktop (`≤ 1380px` / `≤ 1240px`)**: Signal chain nodes tighten cleanly so all 6 stages remain visible at `1280px`; 5- and 6-knob FX grids shift to balanced 3-column rows; `.amp-console` places `Tone & volume` full-width above `Boost | Advanced amp`.
- **Tablet (`≤ 999px`)**: `.side` detaches into a fixed overlay drawer (`width: min(330px, 88vw)`, `z-index: 50`, `--shadow-lg`) over `.side-scrim` (`z-index: 45`, `background: var(--backdrop)`); `#side-grip` and header `.desk-tap` hide; `.chips.amps` reflows from 6 to 3 columns; `.out-grid` stacks to 1 column.
- **Narrow Tablet / Large Phone (`≤ 760px`)**: `.cards` collapses to `1fr`; `.eq-knobs` shifts to 3 columns; Start dialog `.halves` renders `<PairHalf />` first in DOM order above `or` and `<ConnectHalf />`.
- **Phone First-Class (`≤ 560px`)**:
  - **Single-Section Deck View**: Only `#cards > .card.page-active` renders (`display: flex; flex-direction: column; padding: 12px 14px 20px`) so Effect 1 and Output fit cleanly in a single `844px` viewport without scrolling, and vertical knob drags never fight horizontal page swipes.
  - **Collapsible Model Pickers**: Amp and Effect pickers collapse behind a `48px` `.picker-toggle` active-model bar (`Voltage · Crunch  Change >`) so all 6 knobs stay immediately visible above the bottom thumb dock; tapping expands the Bank 1/Bank 2 or Category/Model grid in place and auto-closes on selection.
  - **One-Handed Thumb Action Bar (`≤ 560px`)**: Every active deck pins its primary power/routing switch directly above the `66px` bottom rail (`bottom: calc(66px + env(safe-area-inset-bottom))`, `z-index: 39`, `44px` tall buttons): `Noise gate On/Off`, `Boost On/Off`, `Pre/Post-amp` + `Effect 1/2 On/Off`, and `Cab + mic` on Output — zero DOM duplication (uses desktop header switches via CSS repositioning).
  - **Fixed Thumb-Zone Bottom Dock**: `66px + env(safe-area-inset-bottom)` tall along the bottom edge, combining the fixed `82px`-wide `.readout` button on the left with the 5-column `.phone-dock` / `.rail` navigator on the right.
  - **Zero-CLS Discipline**: Fixed `16px` `.was` slots on every knob, absolute-positioned `.kedit` stepper popover over fixed-height `.kv-wrap`, viewport-fixed `#toast` overlay, permanently mounted connected `#undo` button, fixed `min-width` on `.power`/`Route`/`.readout`/`.cnode`, and consistent desktop `.model-tip` heights guarantee `0px` layout shift during live adjustments.
  - **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` disables animations and transitions cleanly.

## Elevation & Depth

Cata is flat-by-default and conveys structure through cool mineral tonal planes (`--bg` → `--rail` → `--panel` → `--panel-2`) and `1px` architectural hairlines (`--line`, `--line-subtle`), not drop-shadow card elevation. Shadows are strictly rationed to two roles: subtle active-pill separation inside recessed segmented controls (`--shadow-sm`) and true floating layers that sit above the workspace scrim or viewport (`--shadow-lg` on modal sheets, overlay tablet/phone drawer, tooltips, floating knob HUD, and pairing celebration).

### Shadow Vocabulary
- **Micro Surface Lift (`--shadow-sm`)** (`0 1px 2px rgba(15, 23, 42, 0.06)` light / `0 1px 2px rgba(0, 0, 0, 0.4)` dark): Used exclusively on the active selected tab/segment pill inside `--panel-2` wells (`.tab[aria-selected="true"]`, `.seg button[aria-pressed="true"]`, `.bank-switch button[aria-pressed="true"]`, `.position button[aria-pressed="true"]`) and the circular `.tog .thumb`.
- **Floating Overlay Shadow (`--shadow-lg`)** (`0 16px 40px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.08)` light / `0 20px 48px rgba(0, 0, 0, 0.65)` dark): Used exclusively on viewport-floating surfaces — `.sheet` modals, `.celebrate-card`, `.tip` tooltips, `.knob-hud` pill, and the overlay `.side` drawer below `1000px`.
- **Modal & Drawer Scrim (`--backdrop`)** (`rgba(15, 23, 42, 0.48)` light / `rgba(5, 8, 13, 0.72)` dark): Full-viewport backdrop behind modal dialogs, the pairing celebration overlay, and the mobile/tablet overlay preset drawer (`.side-scrim` at `z-index: 45`).

### Named Rules
**The Zero Nested Cards Rule.** Control decks sit flush in the `.cards` hairline grid on `--panel`, and internal subsections (Boost, Advanced amp, FX Options, Global) are separated only by `1px solid var(--line-subtle)` top hairlines — never boxed inside nested rounded cards with borders or shadows.

**The Flat-At-Rest Elevation Rule.** Workspace decks, buttons, chips, signal nodes, and preset rows cast zero drop shadow at rest. Use `--shadow-sm` only for active segmented pills/switch thumbs and `--shadow-lg` only for true floating layers above the page.

## Shapes

Cata's geometry is tight, technical, and understated — disciplined small radii paired with crisp `1px` hairlines and flat geometric SVG iconography.

- **Corner Radius Scale**:
  - `5px` (`xs`): Inline knob stepper buttons (`.kstep`).
  - `6px` (`sm`): Signal-chain node icon badges (`.cicon`, `24×24px`), inner pills inside segmented tracks (`.tab`, `.seg button`, `.bank-switch button`, `.position button`), knob value buttons (`.kv`), small icon actions (`.pundo`, `.pmore`, `.toast-close`), and mobile `.adv-toggle`.
  - `7px` (`md`): Primary interactive standard — all buttons (`.btn`, `.apply`), amp/effect chips (`.chip`), flat bypass switches (`.power`), route pills (`.route`), signal-chain nodes (`.cnode`), picker buttons (`.pick`), text inputs, preset rows (`.prow`, `.pmain`), tooltips (`.tip`), warnings (`.warn`), phone rail stops (`.rail .stop`), and brand icon corners.
  - `8px` (`lg`): Compound containers — segmented track wells (`.tabs`, `.seg`, `.bank-switch`, `.position`), `.readout`, `.knob` tiles, `.tog` switch containers, `.diff` lists, `.amplist`, `.qr` frame, `.paircode-row`, and Start `.halficon`.
  - `12px` (`xl`): Floating modal sheets (`.sheet`) and `.celebrate-card`.
  - `999px` (`pill`): Floating `.knob-hud`, `.tog .track`, firmware status `.tag` badges, and thin custom scrollbars.
  - `50%` (`full`): `8×8px` live status dots (`.sdot`, `.pdot`, `.pmain .dot`, `.arow .dot`, `.nearlist .dot`, which sends out a `2s` fading ring) and `16×16px` toggle thumbs.
- **Iconography**: Custom hand-drawn `24×24` single-weight line SVGs (`Icon.tsx`, `stroke: currentColor`, `stroke-width: 1.85`, `stroke-linecap: round`, `stroke-linejoin: round`, default `16px`, chain `.cicon` badges `15px`, tab/subsection icons `14px`).
- **Rotary Dial Vector Geometry**: Flat `72×72` SVG (`68×68px` main, `60×60px` small deep knobs): three `2px` radial calibration ticks at `-135°`, `0°`, and `+135°` (`opacity: 0.55`); `270°` background arc (`r=29`, `stroke-width: 4.2`, `--track`); active value arc (`r=29`, `stroke-width: 4.4`, `var(--c)` or `--change`); flat center circle (`r=20`, `--cap` fill, `1.4px` `--cap-stroke`, shifting to `1.8px` `--accent` while active); and crisp radial pointer line (`r=7` to `r=18`, `stroke-width: 2.6`, `--ink` or `--change`).

### Named Rules
**The Flat Vector Dial Rule.** Rotary knobs are always flat calibrated SVG geometry with an open `270°` arc, minimal ticks, and a crisp hairline center cap — never metallic gradients, drop shadows, bevels, or physical knob textures.

## Components

Every interactive component in Cata enforces a `2px solid var(--accent)` `:focus-visible` ring with `2px` offset, `touch-action: manipulation` on buttons, and `0.12s`–`0.28s` transitions on `--ease: cubic-bezier(0.16, 1, 0.3, 1)` with zero bounce.

### Buttons
Crisp, flat, hairline-bordered controls that stay quiet until focused or promoted to primary commitment.
- **Shape:** Tight technical radius (`7px`), `1px` border, `13px` weight `600` (`13.5px` on `.apply`).
- **Primary (`.apply`):** Solid `--accent` fill with `--accent-ink` text, `min-height: 40px`, `8px 16px` padding (`filter: brightness(1.06)` hover; `.apply.big` full-width `min-height: 44px`, `14.5px`). In phone-first Start dialogs (`.halves.phone-first .usb-half .apply.big`), the secondary USB path demotes `.apply.big` to `--panel-2` background, `--line` border, and `--ink` text so Phone Pairing clearly leads as primary.
- **Secondary (`.btn`):** `--panel` fill, `1px solid var(--line)`, `--ink` text, `min-height: 38px` (`44px` on `≤ 560px`), `6px 13px` padding; hovers to `--panel-2` with `--muted` border. `.btn.iconbtn` sets `min-width: 38px` (`40px` phone), `6px 9px` padding.
- **Danger (`.btn.danger`):** `--bad-bg` fill, `--bad` text and border; reserved for destructive confirmations.
- **Connection Status (`.btn.conn`):** Unconnected uses `.primary` (`--on` emerald fill, `--on-ink` text, or `--bad` when `.lost`); connected uses `.on` (`--on-soft` wash, `--on` border and `8px` live dot, amp port name + `Disconnect`/`Stop remote` separated by a `1px` hairline, hovering to `--bad-bg`/`--bad` warning state).
- **Utility Variants:** `.pairbtn.on` (cobalt wash when paired), `.pairbtn.away` (amber wash when phone disconnects), `.tapbtn.pulsed` (`140ms` cobalt flash per tap), and `.linkbtn` (borderless underlined `--accent` text action).

### Flat Bypass Switch & Route Controls
Cohesive flat software toggles replacing hardware stompboxes.
- **Bypass Switch (`.power`, `role="switch"`):** `min-height: 36px`, `5px 12px` padding, `7px` radius, `8px` status dot + `On`/`Off`. Off rests on `--panel-2` with `--line` border and `--muted` text; `aria-checked="true"` fills solid `var(--c)` with high-contrast inverted text (`#ffffff` light / `#0b1629` dark). Unsaved changes add a `2px` `--change` outer ring (`box-shadow: 0 0 0 2px var(--change)`).
- **Route Pill (`.route`) & Mobile Position Switch (`.position`):** Desktop uses a `36px` `7px`-radius one-tap pill (`Pre-amp` / `Post-amp`, amber wash when changed); phones (`≤ 560px`) hide `.route` in the header and show `.position`, a full-width 2-column segmented control (`Before amp` / `After amp`, `40px` button height) inside the deck.
- **Binary Toggle (`.tog`, `role="switch"`):** `min-height: 40px`, `6px 12px` padding, `8px` radius `--panel-2` container with label and a `38×22px` pill track (`--track` off → `--on` on) housing a `16px` `--panel` thumb translating `16px` over `0.16s var(--ease)`.

### Chips, Category Tabs & Segmented Controls
Direct-selection matrices designed for fast scanning and one-tap switching.
- **Selection Chips (`.chip`):** `min-height: 44px` (`48px` on phone), `8px 11px` padding, `7px` radius, `--panel-2` fill with `1px solid var(--line)`. Desktop arranges `.chips.amps` in a `6×2` grid (`3×4` tablet, banked `2×3` phone) with primary model name + `11.5px` `--muted` Catalyst name; `.chips.fx-models` uses a `3`-column grid (`2`-column phone). Selected amp chips shift to `--accent-soft` fill and `--accent` border/text; selected FX model chips fill solid `var(--c)` with high-contrast foreground (`#ffffff` light / `#0b1629` dark).
- **Category Tabs & Segmented Controls (`.tabs`, `.seg`, `.bank-switch`):** Recessed `8px`-radius `--panel-2` tracks (`3px` padding, `1px solid var(--line)`) holding `6px`-radius transparent buttons (`min-height: 36px–40px`). Selected buttons lift onto `--panel` with `--shadow-sm` (and `var(--c)` text on FX category tabs). Disabled FX tabs (when the other slot owns that category) dim to `opacity: 0.42`.

### Control Decks & Subsections
Flush hairline grid regions with zero nested cards.
- **Deck (`.card`):** `--panel` background, `20px 24px 24px` padding (`16px 14px 24px` phone), `1px solid var(--line)` perimeter dividers. `.card-head` aligns the `18px` section icon+title on the left and `.card-actions` (Route + Power) on the right over a `1px solid var(--line-subtle)` rule. Clicking a signal-chain node triggers a `0.7s` `--accent-soft` → `--panel` `.flash` keyframe.
- **Subsections (`.subpanels`, `.subsec`):** Separated exclusively by `1px solid var(--line-subtle)` top hairlines and `13px` bold `--muted` `h3` headings (`Boost`, `Advanced amp`, `Options`, `Global`).

### Inputs, Pickers & Modal Sheets
High-clarity dialogs with strict focus trapping (`useDialogFocus`) and Escape/backdrop dismissal.
- **Text Inputs (`.field input`, `.pairrow input`):** `min-height: 42px` (`44px` pairing code), `8px 12px` padding, `7px` radius, `1px solid var(--line)` on `--panel`. Pairing input uses `17px` bold `--font-mono`, `0.14em` tracking, centered.
- **Picker Trigger (`.pick`):** `min-height: 42px`, `7px 12px` padding, `7px` radius `--panel-2` button displaying icon, `12px` `--muted` label, bold current value, and chevron; opens a scrollable modal `.list` (`44px` rows).
- **Modal Sheet (`.sheet`):** Centered over `--backdrop`, `12px` radius, `1px solid var(--line)`, `--shadow-lg`, `max-height: min(88dvh, 760px)`. Width presets: default `480px`, `.pairsheet` `560px`, `.wide` `580px`, `.welcomesheet` `600px`, `.startsheet` `780px`. Header sits on `--panel-2` with `1px` bottom divider.
- **Diff & Warning Blocks (`.diff`, `.warn`):** `.diff` renders a bordered `8px`-radius 3-column table (`1fr auto auto`) showing parameter label, `− old` in `--bad` mono, and `+ new` in `--on` mono before flashing hardware memory — invoked from both the `Readout` diff button and individual slot/library saves in `PresetMenu.tsx`. `.warn` banners use `--change-bg`, `1px solid var(--change-border)`, and `--change` text.

### Navigation (Top Bar, Preset Rail & Phone Thumb Dock)
- **Preset Rail (`.side`):** Tinted `--rail` plane holding `Save all` / `Discard all` buttons (`Save all` promotes to solid `--accent` when `.pending`), `M` Manual + `1A–6B` amp slots, browser library, and `.catl6p`/`.catl6a` file actions. Each `.pmain` row (`min-height: 32px`, `4px 10px` padding on desktop; `44px` on `≤ 560px`) displays a `26px` monospace slot code, truncated preset name, and `8px` `--change` amber dot when edited, flanked by `32×32px` (`44×44px` phone) discard (`.pundo`) and settings (`.pmore`) buttons. Below `1000px`, opening `.side` (`z-index: 50`) reveals `.side-scrim` (`z-index: 45`, `--backdrop`) behind the drawer so tapping outside dismisses cleanly. Selecting a preset calls `clearUndo()` so in-session Undo never crosses preset boundaries. Swapped rows animate with a `0.25s var(--ease)` `--dy` vertical slide; drag targets outline `1px dashed var(--accent)`.
- **Phone Thumb Dock (`.phone-dock`, `.rail`):** Fixed bottom `5`-column grid (`≤ 560px`) sitting right of the fixed `82px` Readout button. Each `.stop` (`min-height: 44px`, `7px` radius) stacks a `16px` icon and `11.5px` short label; `.here` applies `--accent-soft` and `--accent` (or `var(--c)` for FX stops), while bypassed sections dim to `opacity: 0.58`.

### Signal Chain Ribbon (Signature Component)
A single-row horizontal schematic (`.chain`) inside `.deck-bar` on viewports `> 560px`, rendering the live ordered series path (`Gate ─ [Pre FX] ─ Boost ─ Amp ─ [Post FX]`) joined by `24×2px` `--line` `.wire` connectors (`12px` at `≤ 1380px`; they shrink to `10px` / `6px` before nodes truncate) and followed by the parallel Direct Out (`.chain-branch`, `gap: 8px`, `padding-left: 12px`, `1px` `--line` left divider, no glyph) on the right. A click on a node scrolls only when its section is hard to see (less than 75 % of it in view below the bar), then marks the section with a `2.8s` inset `2px` border in the node's colour over a `7 %` wash; with reduced motion the mark shows without animation.
- **Chain Node (`.cnode`):** Interactive `min-height: 44px`, `max-width: 184px` (`280px` on `.cnode.out` so full cab+mic labels like `4x12 Greenback25 · 57 Dynamic` never truncate), `6px 11px 6px 9px` padding, `7px`-radius button on `--panel` with a leading `24×24px` (`6px`-radius) `.cicon` badge on `--panel-2` holding a `15px` icon tinted by `var(--c)`, paired with an `11.5px` `--muted` stage label (`.ck`) and `12.5px` bold truncated value (`.cv`). `.cnode.main` (Amp) highlights with `--accent` border, `--accent-soft` fill, and a `--panel` `.cicon` badge; bypassed `.cnode.off` nodes drop to `--panel-2` with a transparent `--muted` icon badge and `--muted` value. Clicking any node scrolls smoothly to its deck and triggers `.flash`.

### Preset Readout (Signature Component)
Compact hardware-inspired status badge (`.readout`, `min-height: 50px`, `8px` radius on desktop; `82×66px` docked corner button on phone) pairing a `28px` (`22px` phone) bold `--font-mono` `tabular-nums` bank/channel code (`.lcd`: channel `A` in `--accent`, `B` in `--reverb`, `M` in `--on`) with metadata (`On the amp`, status, and `Review & save` prompt). When edited (`.changed`), the entire readout switches to `--change-bg` with `--change` border and text; tapping opens the Diff Review dialog to save or discard.

### Flat Vector Rotary Knob & Floating Value HUD (Signature Component)
Direct-manipulation parameter control (`.knob`, `max-width: 96px` desktop / `100%` fluid cell width in 3-up phone grids, `role="slider"`, keyboard Arrow / PageUp / PageDown / Home / End):
- **Count-Matched Effect Knob Grid (`.fxknobs`):** Effect decks place the primary Amount/Mix knob and all deep parameter knobs directly as siblings in one aligned CSS Grid keyed by `data-count` (3-up for 2–3, 4-up for 4/7/8, 5-up for 5, 6-up single row for 6 at `> 1380px` stepping to 3×2 below `1380px`, and 3-up on phone) with zero shaded outlier tiles and zero 5+1 orphans.
- **Immediate Drag:** Pointer drag on `.kdial` (`76×76px` desktop, `70×70px` on 6-up FX strips at `> 1380px`, `80×80px` phone; bold `5.4px`/`5.8px` arcs, `r=21.5` flat cap, `3.2px` radial pointer; `touch-action: none`, `cursor: ns-resize`, `210px` full-sweep travel) starts immediately on both mouse and touch with zero hold delay (`3px` deadzone), pushing live values to the floating 2-line `.knob-hud` pill (`position: fixed; top: calc(16px + env(safe-area-inset-top))` desktop / `22px` phone, `--panel` surface, `--change` amber border when edited / `--accent` when clean): line 1 shows label + `22px` (`24px` phone) bold mono current value (`--on` emerald when changed, `--ink` when clean); line 2 reserves a fixed `18px` row showing `− was <saved>` in `--bad` crimson (or `Saved`/`Manual` when clean) with `0px` vertical jump across the saved point.
- **Zero-Shift Exact Edit & Revert:** `.kv` sits inside a fixed-height `.kv-wrap` (`26px` desktop / `44px` phone); tapping opens `.kedit` centered as an `position: absolute` floating popover (`--shadow-lg`) so opening the editor never shifts surrounding rows. Every knob reserves a fixed `16px` `.was` slot underneath so editing or reverting any clean knob causes `0px` vertical shift.

### Tooltips, Toasts & Pairing Celebration
- **Accessible Tooltip (`.tip`, `role="tooltip"`):** Single viewport-clamped floating bubble (`max-width: 320px`, `7px` radius, `--ink` background, `--bg` text, `--shadow-lg`). Triggered by `350ms` mouse hover, immediate `:focus-visible` (attaching `aria-describedby`), or `380ms` touch hold on non-knob `[data-tip]` elements (suppressing the synthetic release click so reading a tip never changes live amp state).
- **Toasts (`.toast`):** Full-width flush strip beneath `.deck-bar` (`10px 20px`, `1px` bottom border) using `--on-soft` for confirmations and `--bad-bg`/`--bad` (`role="alert"`) for errors and untested-firmware warnings, with a `30×30px` dismiss button.
- **Pairing Celebration (`.celebrate`):** Non-blocking centered `12px`-radius card over `--backdrop` animating in over `0.28s var(--ease)` (`scale(0.95) translateY(8px)` → `1 / 0`) with a `52×52` `--on-soft`/`--on` SVG checkmark ring.

## Do's and Don'ts

### Do:
- **Do** separate control decks and subsections with `1px` architectural hairlines (`--line` and `--line-subtle`) on mineral-neutral planes rather than wrapping sections in nested rounded cards.
- **Do** render every numeric parameter value, slot badge, tempo, diff reading, and pairing code in `--font-mono` with `font-variant-numeric: tabular-nums`.
- **Do** bind Catalyst FX category styling through the local `--c` custom property using the hardware-faithful tokens (`--delay`, `--mod`, `--pitch`, `--reverb`) so tabs, selected chips, arcs, bypass switches, and signal-chain `.cicon` badges remain synchronized and ≥4.5:1 in both themes.
- **Do** keep rotary knobs immediately draggable on touch (`touch-action: none`, zero hold delay) while displaying live adjustments in the elevated `.knob-hud` pill and providing tap-to-edit steppers (`.kedit`) plus keyboard slider controls.
- **Do** require an explicit parameter diff or slot-list confirmation dialog before writing edits to hardware amp flash or discarding multiple drafts.
- **Do** preserve full WCAG AA text contrast in `body.offline` mode by dimming only `.kdial` graphics (`opacity: 0.52`) instead of fading entire panels.

### Don't:
- **Don't** introduce skeuomorphic guitar hardware cosplay — no faux brushed metal, 3D screws, leather tolex textures, chrome bezels, bevel gradients, or physical stompbox switches.
- **Don't** fall back to warm-stone/beige neutral palettes or floating SaaS card stacks that break Cata's cool mineral-neutral Studio Track Sheet architecture.
- **Don't** add external CDN requests or third-party web-font imports; Cata must remain install-free and fully functional offline with Preact only.
- **Don't** use `--change` amber for decorative accents or standard actions — keep amber exclusive to unsaved diffs and hardware overwrite cautions.
- **Don't** apply horizontal swipe navigation over rotary knob decks on mobile, or place touch-hold tooltips on `.knob` targets where they would interfere with direct vertical dragging.
- **Don't** use spring/bounce easing curves; keep every state transition crisp on `--ease: cubic-bezier(0.16, 1, 0.3, 1)`.
