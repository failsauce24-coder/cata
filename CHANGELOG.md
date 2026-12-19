# Changes made on my fork
Added fs1 and fs2 mapping

Changed fx loop toggle to default to on (visual change only)



# Changelog

This file records the important changes to Cata. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The version numbers follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.0] - 2026-12-13

### Added

- Linux documentation: the user guide tells what Linux needs, such as the kernel driver, the ALSA
  sequencer and access to the device files. It tells how to check that Linux sees the amp, and what
  Snap and Flatpak browsers need. The README tells that the main device can run Linux. Cata is tested
  on Pop!_OS.
- A link to the source code on GitHub in the footer and on the start screen.
- **Devices nearby.** The main device finds the devices on the same network that show the start
  screen of Cata. Click **Pair** on the main device, and select **Accept** on the other device: it is
  the remote, with no code to type. The QR code and the six-digit code still operate.

### Changed

- Cata is now tested on the Catalyst 100 with firmware 2.02. Users confirmed that it works, so the page
  no longer shows **Not tested** and the warning for this amp.
- The page and the docs tell that Cata is for the Line 6 Catalyst amps, and that it is tested only on
  the Catalyst 60 and the Catalyst 100.

### Fixed

- On a phone, the start screen cut off the demo offer when it showed an amp. Now the middle part
  scrolls, and the demo offer stays in view.

## [0.2.0] - 2026-12-06

### Added

- **Share.** On a phone or a tablet, an export opens the share sheet: Google Drive, Dropbox, Files, email or a
  different app, with no sign-in in Cata. On a computer, the file downloads, as before. Chrome shares
  only some types of file, so there the name gets `.txt` at the end. The imports accept `.txt` files.
- **Sync** of the libraries between the main device and a remote. When the remote connects and the two
  libraries are different, it asks to sync them, with "Don't ask again". A button under the library
  syncs at any time: **Sync with the main device** on the remote, **Sync with the remote** on the main
  device. Before it syncs, it shows the presets that each device gets. Sync copies only what is missing
  on each side, and deletes nothing.
- Cata connects to a Catalyst 100 or 200 as that model. These models have the same MIDI table as the
  Catalyst 60 with firmware 2, so Cata should work with them. They are not tested, so the page shows
  **Not tested** and a warning.
- Preset and set files that you save from a Catalyst 100 or 200 are for that model.
- `/version.json` tells which build a server has, for example `{ "version": "0.1.1-3-gf10fb01" }`.
- The build argument `APP_VERSION` gives the version to a Docker build, which has no git data.
- `pnpm release x.y.z` updates CHANGELOG.md and the version, commits and makes the tag. It does not
  push.

### Changed

- When the amp loads, reads or saves, the page shows it. The readout shows the preset that you
  selected at once, says what the amp does, and has a moving bar. The preset row pulses until the amp
  plays the preset. Dialogs have a progress bar, which fills for all 12 presets. The controls are locked
  meanwhile, because a change during a load was lost.
- The welcome dialog and the documents tell which amps Cata supports: firmware 2.02, tested on the
  Catalyst 60.
- The welcome dialog shows the exact build, for example 0.1.1-3-gf10fb01. Before, all builds between
  two releases showed the same version.
- The version is only in the root `package.json` and in the release tag. The packages `core` and `web`
  have no version.
- The server answers 404 for an address that is not a file. Before, it sent the page for each address,
  also for `/robots.txt`. The page has only one address, `/`.
- The server sends `.txt` files as text and `.xml` files as XML. Before, it sent them as binary data.
- "Pair a phone" is now **Remote control**, with a new icon. Any second device can be a remote, not
  only a phone. The device with the amp is the main device. On the start screen, "Pair with a
  computer" is now **Use as a remote**, and its button is **Join**. "Unpair" is now **Stop remote**.
- The documents tell which browsers can be the main device (Web MIDI) and which can be a remote
  (WebRTC). Chrome on Android is tested as the main device.
- With a remote, the main device keeps the drafts of the 12 presets on the amp. Both devices show the
  same drafts, and you can save or discard on either device. Before, each device kept its own drafts:
  after a save on one device, the other device showed an old draft, and a discard there put the old
  sound back on the amp. Each device keeps its own library.

### Fixed

- The six-digit remote code is large now (40 px). A style for the text near it made it small.

## [0.1.1] - 2026-12-05

### Changed

- In the demo, the button in the header leaves the demo. The start screen then tells you that you left
  the demo, and the Back button of the browser does not go into the demo again.

## [0.1.0] - 2026-12-05

The first public version.

### Added

- An editor in the browser for the Line 6 Catalyst 60 (firmware 2.02), over Web MIDI.
- All the controls of the amp, with the advanced effect settings, in the units of Catalyst Edit.
- Changes on the amp show on the page: knobs that you turn and presets that you select.
- Drafts for each preset, and a list of the changes before Cata saves.
- A preset manager: rename, copy, move, swap, save all and discard all.
- A library of presets in the browser.
- Catalyst Edit files: one preset (`.catl6p`) and a set of twelve (`.catl6a`).
- A phone remote: pair a phone with a QR code or a six-digit code, over WebRTC on the local network.
- An installable app (PWA).
- A demo amp: try Cata without an amp, in all browsers (`?demo`).
- `cata-core`: a protocol library without platform code, for other programs.
- Tests in Chromium, Firefox and WebKit, and tests on a real amp.

[Unreleased]: https://github.com/tranhd95/cata/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/tranhd95/cata/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/tranhd95/cata/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/tranhd95/cata/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/tranhd95/cata/releases/tag/v0.1.0
