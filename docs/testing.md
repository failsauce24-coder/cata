# Testing

This document tells you how to test Cata, with and without an amp.

| Test                        | Command (in the top folder)                             | Amp necessary | In CI |
| --------------------------- | ------------------------------------------------------- | ------------- | ----- |
| [Core tests](#core-tests)   | `pnpm check`                                            | No            | Yes   |
| [Page tests](#page-tests)   | `pnpm test:e2e`, `pnpm --filter cata-web test:browsers` | No            | Yes   |
| [Server tests](#server-tests) | `pnpm build`, then `pnpm --filter cata-web test:server` | No          | No    |
| [Amp tests](#amp-tests)     | `pnpm test:amp`                                         | Yes           | No    |
| [Real phones](#real-phones) | A checklist, by hand                                    | Yes           | No    |

CI runs on each push to `main` and on each pull request. It does a lint and a type check, runs the core
tests, builds the packages, and runs the page tests in Chromium, Firefox and WebKit.

## Core tests

The core tests use Vitest. They are in `core/test/`.

- **Expected values.** [`core/test/golden.json`](../core/test/golden.json) contains the expected bytes
  and values: frames, control changes, state, settings, and preset and set files byte for byte.
- **Units.** The tests compare each advanced setting with the value that a player sees: dB, ms, Hz,
  semitones and note lengths.
- **A simulated amp.** [`core/test/amp.test.ts`](../core/test/amp.test.ts) runs the `Amp` class from
  start to end. It examines the connection after a pause, the reports, save, preset and set files, and
  the keep-alive during a full read.

To run only the core tests, use `pnpm --filter cata-core test`. The git hook runs them before each
push.

## The simulated amp

Cata has a simulated Catalyst 60 ([`web/src/simAmp.ts`](../web/src/simAmp.ts)). It answers like the
real amp and has twelve presets. It never uses Web MIDI, so it operates in all browsers. It keeps its
drafts and library apart from the real ones.

You can open it in two modes ([`web/src/demo.ts`](../web/src/demo.ts)):

| Address | Builds              | Effect                                                                                                          |
| ------- | ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `?demo` | All                 | The demo. The page connects to the simulated amp at once.                                                       |
| `?sim`  | The dev server only | The simulated amp shows on the start screen like a real amp. Click it to connect. The page tests use this mode. |

The build loads the simulated amp as a separate file, only in these two modes.

In the browser console, you can operate the simulated amp:

| Command                   | Effect                         |
| ------------------------- | ------------------------------ |
| `simAmp.turn("gain", 80)` | Turn a knob on the amp to 80 % |
| `simAmp.unplug()`         | Disconnect the USB cable       |
| `simAmp.plug()`           | Connect the USB cable again    |
| `simAmp.reset()`          | Put the factory presets back   |

Like the real amp, the simulated amp keeps its presets and its current sound when the page loads again.
It keeps them in the `localStorage` of the browser.

## Page tests

The page tests use Playwright. They are in `web/e2e/*.panel.spec.ts`. They need no amp, and they use
the simulated amp. They change nothing on a real amp.

Install the browsers one time:

```sh
pnpm --filter cata-web exec playwright install chromium firefox webkit
```

Then run the tests:

```sh
pnpm test:e2e                              # Chromium only
pnpm --filter cata-web test:browsers       # Chromium, Firefox and WebKit
```

| Playwright project | Browser engine | Used by                                     |
| ------------------ | -------------- | ------------------------------------------- |
| `panel`            | Chromium       | Chrome, Edge, Chrome on Android             |
| `panel-firefox`    | Firefox        | Firefox                                     |
| `panel-webkit`     | WebKit         | Safari, and all browsers on iPhone and iPad |
| `amp`              | Chromium       | The [amp tests](#amp-tests)                 |

When a test fails, Playwright puts a trace of the test in `web/e2e/.results/`. In CI, you can
download them from the run for seven days.

### Pairing tests

The pairing tests connect two browser contexts over WebRTC. Before these tests, a probe examines if
two contexts can connect in this browser. If they cannot, the tests skip:

- On Windows, the WebKit of Playwright has no WebRTC.
- On Windows, the Firefox of Playwright finds no network address on a `localhost` page.

On Linux (CI) and macOS, the pairing tests run in all three engines.

The tests of devices nearby ([`pair.near.panel.spec.ts`](../web/e2e/pair.near.panel.spec.ts)) put each
test on its own network. Each browser context sends its own address in `X-Forwarded-For`. Thus
Playwright starts the dev server with `TRUST_PROXY=1`. Playwright uses a dev server that runs already
as it is. Stop a dev server that runs without `TRUST_PROXY=1`, because then all test devices are on one
network.

The WebKit of Playwright is not Safari. Thus also do the [checklist on real phones](#real-phones)
before a release.

### Firefox on Windows

On some Windows builds, the Firefox of Playwright does not start from its usual folder under
`AppData\Local`. The error is "side-by-side configuration is incorrect". To correct it, install the
browsers in a different folder:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = "$HOME\.cache\ms-playwright"
pnpm --filter cata-web exec playwright install chromium firefox webkit
pnpm --filter cata-web test:browsers
```

To keep the setting, set `PLAYWRIGHT_BROWSERS_PATH` as a user environment variable.

## Server tests

The page tests use the Vite dev server. The production server,
[`web/server/serve.ts`](../web/server/serve.ts), is different. Thus
[`web/server/serve.test.ts`](../web/server/serve.test.ts) starts `serve.ts` with the built page and
examines its responses: the page, the built files, the file types and the cache headers. A path that is
not a file must get 404, not the page. The tests use the test runner of Node, with no packages.

[`web/server/signal.test.ts`](../web/server/signal.test.ts) examines the pairing server without the
built page: the network groups of addresses, the devices nearby, the invites and the limits.

```sh
pnpm build
pnpm --filter cata-web test:server
```

## Amp tests

The amp tests are in `web/e2e/*.amp.spec.ts`. They use a real amp on this computer.

The amp tests run only when you name them: `pnpm test:amp` (or `playwright test --project=amp`). A plain
`playwright test` does not run them, so that it never writes to an amp that is connected by chance.

> [!CAUTION]
> `pnpm test:amp` loads, renames, swaps and saves presets on the amp. A sound that is not saved in a
> preset is lost. Before you start, close Catalyst Edit and all other tabs of Cata.

The tests protect your presets:

1. Before the tests, they read all twelve presets two times. They continue only if the two reads are
   the same.
2. After the tests, they compare the amp with that copy. If a preset is different, they write the copy
   back. They do this also when a test fails. If they cannot write the copy back, the run fails and
   tells you where the copy is.

The tests keep the copies in `web/e2e/.from-amp/`. Git ignores this folder.

CI does not run the amp tests.

## Real phones

Emulated phones do not show all problems, mostly on iPhone. Before a release, do this checklist on a
real iPhone and a real Android phone. Use the same Wi-Fi network as the main device.

1. Start a remote with the QR code. Then start it again with the six digits. Use Chrome or Edge on
   the computer. On the phone, do this one time in its usual browser and one time in Firefox.
2. Turn a knob on the phone. Make sure that the amp changes. Turn a knob on the amp. Make sure that
   the phone changes.
3. Load a different preset, change it, and save it. Then change it and discard the change. Make sure
   that the computer shows the same drafts as the phone.
4. Turn the phone to landscape and back. Lock the phone for one minute, then unlock it. Make sure that
   the phone connects again, or tells you what to do.
5. Put a different preset in the library of each device. Select **Sync with the main device**. Make
   sure that both libraries then have both presets.
6. Select **Export library** on the phone. Make sure that the share sheet opens, and save the file to
   Google Drive or Files. On Android, the name ends in `.txt`. Add the file again with **Add from
   file**.
7. Make sure that no part of the page goes past the edge of the screen. Make sure that you can touch
   each button easily with a thumb.
8. On the Android phone, connect the amp directly with a USB cable, in Chrome. Make sure that Cata
   finds the amp and that a knob change reaches the amp.
