# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary**: Line 6 Catalyst guitar amp owners of all skill levels — from beginners learning what amp voicings and effects do, to experienced players sculpting 12-preset setlists and tweaking tones live.
- **Two equal operating scenes**:
  - **Desktop at home** (USB MIDI in Chrome/Edge, mixed room lighting): building tones, comparing effects, organizing 12 amp slots and a browser preset library, importing/exporting Catalyst Edit files.
  - **Phone (or tablet, or a second computer) as a remote while playing or rehearsing** (paired over local Wi-Fi WebRTC with the main device, standing/sitting with guitar in hand, sometimes in dim rooms): fast one-handed EQ tweaks, toggling boost/effects, switching presets, and checking signal-chain status.

## Product Purpose

Cata is an unofficial, install-free browser editor and wireless remote for the Line 6 Catalyst guitar amps (firmware 2.02, tested on the Catalyst 60 and Catalyst 100). It exposes every amp and deep parameter in plain musical language, keeps unsaved edits as recoverable drafts with clear diffs before flashing hardware memory, and lets any second device with a browser on the same Wi-Fi (usually a phone) control the entire rig without installing an app or creating an account.

Success means a guitarist can connect or pair in seconds, dial tones effortlessly on either desktop or phone without fighting the UI, understand what each control does musically, and commit presets to amp flash with full confidence.

## Positioning

Unlike Line 6 Catalyst Edit (a desktop-only installable app with no phone remote and no multi-preset draft/diff workflow) and unlike skeuomorphic guitar VST3 plugins, Cata runs directly in the browser with zero install, turns any second device with a modern browser into a full remote, explains every control in musician-friendly plain English, and previews parameter diffs before writing to amp flash.

## Operating Context

- **Hardware connection**: One exclusive Web MIDI editor session at a time (must not overlap with Catalyst Edit or another Cata tab).
- **Remote (pairing)**: The main device (desktop Chrome/Edge or Android Chrome) hosts USB MIDI and generates a one-time 10-minute QR link + 6-digit code; the remote (any modern browser) connects directly over local-network WebRTC with automatic reconnection on tab reload. The main device owns the drafts of the 12 slots, so either device can save; each device keeps its own library, and **Sync** merges the two.
- **Workflows**: Live parameter tweaking (bidirectional sync with physical amp knobs), multi-preset drafting and slot swapping, browser IndexedDB library, single-preset (`.catl6p`) and full-12-preset backup (`.catl6a`) import/export; on phones and tablets, exports go to the share sheet (Google Drive, Dropbox, Files) with no sign-in.
- **Installability**: Progressive Web App installable to home screen over HTTPS.

## Capabilities and Constraints

- **Runtime footprint**: Keep minimal runtime dependencies — Preact only (`cata-core` workspace package), no heavy UI frameworks, no external CDNs, and platform system UI/monospace font stacks only (user explicitly declined bundling self-hosted WOFF2 fonts).
- **Functional preservation**: Preserve the full WebRTC remote (pairing), Catalyst Edit `.catl6p` / `.catl6a` file compatibility, bidirectional hardware MIDI sync, preset draft/library persistence, and all amp/effect/deep controls.
- **Legal & safety**: Retain the clear unofficial disclaimer ("Not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group"), firmware 2.02 tested-scope notice, and safeguards against accidentally overwriting hardware presets.
- **Browser constraints**: Web MIDI runs in Chromium desktop/Android browsers; other browsers reach the amp only as a remote, over WebRTC, which all modern browsers have.

## Brand Commitments

- **Name**: Cata
- **Voice**: Plain-spoken, musician-first, honest about hardware limits and real-gear references (`tips.ts`).
- **Binding visual constraints (from user)**:
  - Must feel **genuinely clean**, modern, and UX-first (controls manager usability is the primary focus on both desktop and phone).
  - Strictly **no skeuomorphic hardware-inspired / VST3 plugin / "Winamp 2003" look** (no faux brushed metal, fake 3D screws/chrome hex nuts, or physical-amp cosplay).
  - Must break away from the generic warm-stone "default Claude Code" look.

## Evidence on Hand

- Existing live application: `web/` (Preact + Vite + TypeScript, `pnpm dev`, `pnpm check`, `pnpm test:e2e`).
- Musician-authored parameter & gear guides: `web/src/ui/tips.ts` and `web/src/ui/describe.ts`.

## Product Principles

1. **Direct manipulation first, especially on phones**: Turning a parameter, toggling an effect, or switching a preset must feel immediate and thumb-safe with zero hidden gesture traps.
2. **Clarity over ornament**: Visual structure serves fast scanning and confident control; never cosplay physical hardware at the expense of legibility or touch ergonomics.
3. **Safe by default with real hardware flash**: Draft freely, see exact diffs before committing to amp slots, and never destroy presets or drop live sessions on a stray tap.
4. **Equal dignity for desktop and phone**: Phone pairing is a first-class entry path, not an afterthought tucked beneath desktop USB instructions.
5. **Explain the sound in musical terms**: Keep plain-English parameter tips accessible across mouse, touch, and keyboard without disrupting live tone tweaking.

## Accessibility & Inclusion

- Meet WCAG 2.1 AA contrast (`≥4.5:1` text, `≥3:1` UI components) in both light and dark themes.
- Full keyboard navigation, visible focus states, dialog focus trapping, and keyboard/touch access to parameter tips.
- Minimum `44×44px` touch targets for primary mobile controls and `≥11–12px` minimum functional text size.
