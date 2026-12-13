# Cata

Cata is an unofficial editor for the Line 6 Catalyst 60 and Catalyst 100 guitar amps. It runs in a web
browser and connects to the amp over USB with Web MIDI. You do not install a program, and you do not
make an account. Any second device with a browser on the same Wi-Fi network can be a remote for the
amp: a phone, a tablet or a different computer.

### Try it at [usecata.app](https://usecata.app), without any installation

No installation needed. But if you miss installing things, you can still install it: on your phone,
select “Add to Home Screen”. Cata then opens like a real app, icon and all.

> [!IMPORTANT]
> Cata is not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group. Cata is
> tested only on the Catalyst 60 and the Catalyst 100 with firmware 2.02. The Catalyst 200 should work
> too, but it is not tested (see [Supported amps](#supported-amps)). Use it at your own risk.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/desktop-dark.png">
  <img src="docs/images/desktop-light.png" alt="Cata on a computer, connected to the simulated amp. The presets are at the left. The signal chain is at the top. The amp and effect controls are below it.">
</picture>

## Features

- **All the controls of the amp**, with the advanced effect settings, in the units that Catalyst Edit
  shows. Each control has an explanation.
- **Changes on the amp show on the page.** When you turn a knob or select a preset on the amp, Cata
  shows it.
- **Drafts.** Cata keeps your changes to each preset until you save or discard them. Before Cata saves,
  it shows a list of the changes.
- **Preset manager.** Rename, copy, move and swap presets. Save or discard all changes in one step.
- **Library.** Keep presets in the browser that are not on the amp.
- **Catalyst Edit files.** Open and save one preset (`.catl6p`) or a set of twelve (`.catl6a`).
- **Share to the cloud.** On a phone, an export goes to Google Drive, Dropbox or a different app
  through the share sheet, with no sign-in in Cata.
- **Remote.** Control the amp from any second device with a browser. Select the device under
  **Devices nearby** and accept on it, as with Bluetooth, or scan a QR code or type a six-digit code.
  The remote gets the full page, and both devices stay in control. **Sync** makes the
  libraries of the two devices the same.
- **Demo amp.** Try Cata without an amp, in all browsers, with a simulated Catalyst 60.
- **Installable.** Install Cata as an app from a site that uses HTTPS.

## Browser support

A device can have one of two roles:

- 🔌 **Main device:** its browser connects directly to the amp with a USB cable. This needs Web MIDI.
- 🔄 **Remote:** a second device controls the amp through the main device, over Wi-Fi. **Any device
  with a modern browser can be a remote.**

| Browser                                    | 🔌 Main device | 🔄 Remote |
| ------------------------------------------ | ------------- | -------- |
| Chrome, Edge on a computer                 | ✅ Yes         | ✅ Yes    |
| Chrome on Android                          | ✅ Yes         | ✅ Yes    |
| Firefox                                    | ❔ Not tested  | ✅ Yes    |
| Safari, and all browsers on iPhone or iPad | ❌ No          | ✅ Yes    |

We test the remote in the browsers in the table. Other modern browsers should also operate.

A computer can run Windows, macOS or Linux. Line 6 makes no Catalyst Edit for Linux, so on Linux Cata
lets you edit the amp (see [Linux](docs/user-guide.md#linux)).

## Supported amps

Cata supports firmware 2.02. If your amp has an earlier firmware, update it as Line 6 tells you.

| Amp                           | Firmware 2.02        |
| ----------------------------- | -------------------- |
| Catalyst 60, Catalyst 100     | ✅ Tested            |
| Catalyst CX 60, CX 100        | 🟢 Very likely works |
| Catalyst 200, Catalyst CX 200 | ❔ Should work       |
| All models, other firmware    | ⚠️ Not supported    |

**Why should the other models work?** With firmware 2, the Catalyst 60, 100 and 200 have the same MIDI
table (see the Catalyst CX Pilot's Guide). The models are different in power, speakers and connections,
not in the amp and effect controls. Cata is tested on the Catalyst 60 and the Catalyst 100. But nobody
has tested Cata on a Catalyst 200 or CX 200. Thus Cata shows **Not tested** and a warning when you
connect one. Make a copy of your presets before you save.

**Why do the CX 60 and CX 100 very likely work?** A CX amp tells the editor that it is the Catalyst of
the same size, and Catalyst Edit also does not make them different. Thus Cata uses the tested tables
for them and shows **Tested** on the start screen. But nobody has tested Cata on a CX amp.

**Do you have a Catalyst 200 or a CX model?** Please tell us if Cata works. Open an
[issue](https://github.com/tranhd95/cata/issues) with the model, the firmware and what you see.

## Quick start

The quickest way is [usecata.app](https://usecata.app):

1. Close Catalyst Edit.
2. Connect the amp to the computer with a USB cable.
3. Open [usecata.app](https://usecata.app) in Chrome or Edge.
4. Click the amp on the start screen. Allow MIDI when the browser asks.

You have no amp? On the start screen, click **Try a demo amp**.

### Run it on your computer

To run your own copy, for example to change the code:

1. Install [Node.js 22](https://nodejs.org/) and [pnpm 10](https://pnpm.io/installation).
2. Get the code and start the editor:

   ```sh
   git clone https://github.com/tranhd95/cata.git
   cd cata
   pnpm install
   pnpm dev
   ```

3. Close Catalyst Edit.
4. Connect the amp to the computer with a USB cable.
5. Open <http://localhost:5173> in Chrome or Edge.
6. Click the amp on the start screen. Allow MIDI when the browser asks.

## Documentation

| Document                             | Contents                                                          |
| ------------------------------------ | ----------------------------------------------------------------- |
| [User guide](docs/user-guide.md)     | Connect, edit, presets, library, files, remote, limits, problems  |
| [Architecture](docs/architecture.md) | The packages, the transport, the amp's protocol, the remote       |
| [Testing](docs/testing.md)           | Unit tests, the simulated amp, browser tests, tests on a real amp |
| [Hosting](docs/hosting.md)           | Why to host Cata, and a recipe with Docker and Caddy              |
| [`cata-core`](core/README.md)        | The protocol library, for other programs                          |
| [`cata-web`](web/README.md)          | The editor page: scripts and files                                |
| [Contributing](CONTRIBUTING.md)      | Report a problem, prepare a change, rules, how to write text      |
| [Security](SECURITY.md)              | Report a vulnerability                                            |
| [Changelog](CHANGELOG.md)            | The important changes                                             |

## Repository

| Folder  | Package     | Contents                                                         |
| ------- | ----------- | ---------------------------------------------------------------- |
| `core/` | `cata-core` | The amp's protocol and data. No browser, Node or MIDI port code. |
| `web/`  | `cata-web`  | The editor page over Web MIDI, and the server for the remote.    |
| `docs/` |             | The documentation.                                               |

`DESIGN.md` and `PRODUCT.md` are inputs for the design tool that made the page. See
[docs/architecture.md](docs/architecture.md#design-files).

## Contact

[@tranhd95](https://github.com/tranhd95) made Cata. The idea came from [VIA](https://usevia.app), which
sets up a keyboard in the browser without an app to install. To report a problem or suggest an idea,
[open an issue](https://github.com/tranhd95/cata/issues). See [Contributing](CONTRIBUTING.md). To report a
vulnerability, see [Security](SECURITY.md).

## License

Cata uses the [MIT License](LICENSE). The web page contains Preact, code adapted from the QR Code
generator library by Project Nayuki, and the GitHub mark from Octicons, all under the MIT License. Their
notices are in [web/public/third-party-notices.txt](web/public/third-party-notices.txt), which is also in
the built page.

Line 6, Catalyst and Catalyst Edit are trademarks of Yamaha Guitar Group, Inc. Cata uses these names
only to identify the amp that it works with.
