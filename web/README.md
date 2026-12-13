# cata-web

`cata-web` is the editor page of Cata. It connects to the Line 6 Catalyst 60 or Catalyst 100 over Web
MIDI, and it uses [`cata-core`](../core/README.md) for the protocol. It also contains the small server
that connects a remote to the main device.

For the functions of the page, read the [user guide](../docs/user-guide.md).

> [!IMPORTANT]
> Not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group. Tested only on the
> Catalyst 60 and the Catalyst 100 with firmware 2.02. The Catalyst CX 60 and CX 100 very likely work.
> The Catalyst 200 and CX 200 should work. These models are not tested.

## Scripts

Run `pnpm install` one time in the top folder of the repository. Then, in this folder:

```sh
pnpm dev            # the editor at http://localhost:5173 (build the core first, or use `pnpm dev` at the top)
pnpm dev:pair       # the same, open to the local network, to connect a remote
pnpm check          # lint and types
pnpm build          # the production build in dist/
pnpm serve          # serve dist/ and the pairing messages (port $PORT, or 8080)
pnpm test:e2e       # the page in Chromium; no amp necessary
pnpm test:browsers  # the page in Chromium, Firefox and WebKit
pnpm test:amp       # the page on a real amp. CAUTION: it writes presets. Read docs/testing.md first
```

- To use the demo amp, open <http://localhost:5173/?demo>. To connect to it from the start screen, open
  `?sim`. See [docs/testing.md](../docs/testing.md#the-simulated-amp).
- To connect a real second device as a remote to the dev server, use `pnpm dev:pair`. The link in the QR code
  then contains the network address of this computer, not `localhost`.
- To host the page, read [docs/hosting.md](../docs/hosting.md).

## Dependencies

The page ships one package: Preact. Preact has no dependencies. All the other packages are development
tools. Keep it so: use a function of the browser before you add a package.

## Files

| File                 | Contents                                                                            |
| -------------------- | ----------------------------------------------------------------------------------- |
| `src/webmidi.ts`     | The `Transport` for `cata-core`: the MIDI ports of the amp in Web MIDI              |
| `src/device.ts`      | The amp for the page: connect, set, save, files                                     |
| `src/pair/`          | Pairing: the WebRTC link, the main device's side, the remote amp of the remote      |
| `src/qr.ts`          | QR codes for the pairing link                                                       |
| `src/demo.ts`        | The demo (`?demo`) and the simulated amp for tests (`?sim`)                         |
| `src/simAmp.ts`      | The simulated amp. A separate file of the build, loaded only in these modes         |
| `src/ui/store.ts`    | The state of the page, and the actions that change it                               |
| `src/ui/manager.ts`  | The preset manager: drafts, the library, when to read and when to write             |
| `src/ui/storage.ts`  | The library and the drafts in the database of the browser (IndexedDB)               |
| `src/ui/describe.ts` | Labels, ranges, units and explanations of each control                              |
| `src/ui/tips.ts`     | The longer explanations of the controls                                             |
| `src/ui/files.ts`    | Preset, set and library files: download, or the share sheet on a phone or tablet    |
| `src/ui/sync.ts`     | Sync of the libraries of the main device and the remote                             |
| `src/ui/*.tsx`       | Components: knob, cards, signal chain, readout, presets, dialogs                    |
| `server/signal.ts`   | The pairing messages                                                                |
| `server/serve.ts`    | A small production server: `dist/` and `signal.ts`                                  |
| `e2e/`               | Playwright tests: without an amp (`*.panel.spec.ts`), with an amp (`*.amp.spec.ts`) |
