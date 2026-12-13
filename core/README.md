# cata-core

`cata-core` is an unofficial protocol library for the Line 6 Catalyst 60 and Catalyst 100 guitar amps.
It contains the messages that the amp understands, and the data about the amp: models, controls,
ranges and units.

The library has no MIDI port, no user interface and no browser or Node code. The program that uses it
supplies the connection to the amp. Thus you can use it with Web MIDI, a MIDI library for Node,
Bluetooth MIDI or a test double.

> [!IMPORTANT]
> Not affiliated with, endorsed by or supported by Line 6 or Yamaha Guitar Group. Tested only on the
> Catalyst 60 and the Catalyst 100 with firmware 2.02. The Catalyst CX 60 and CX 100 answer as the
> Catalyst 60 and 100, so they very likely work. The Catalyst 200 and CX 200 have the same MIDI table
> and should work. These models are not tested. A different firmware can operate differently.

## Install

The package is not on npm at this time. Use it from this repository as a workspace package:

```json
{ "dependencies": { "cata-core": "workspace:*" } }
```

Build it before you use it: `pnpm --filter cata-core build`. The build goes to `core/dist/`.

The library needs Node 22 or a current browser. It has no runtime dependencies.

## Use

Supply a `Transport`. A transport sends one complete MIDI message, and gives each complete message from
the amp to a listener. This example uses Web MIDI:

```ts
import { Amp, type Transport } from "cata-core";

const transport: Transport = {
	send: (message) => output.send(message),
	onMessage: (listener) => {
		input.onmidimessage = (event) => listener(event.data);
		return () => {
			input.onmidimessage = null;
		};
	},
};

const amp = new Amp(transport, { onChange: (a) => render(a.state) });
await amp.connect(); // identity, model and firmware check, full read; then it follows the amp
amp.info; // { name: "Catalyst 60", model: true, firmware: "2.02", tested: true }

await amp.setTone({ amp: "Chime", gain: 40, fx2Model: "Hall" }); // main controls, 0-100 %
await amp.setEffect("fx2", "Decay", 70); // advanced settings, in the units of Catalyst Edit
await amp.recall(4); // 0 = Manual, 1-12 = 1A ... 6B
const set = await amp.exportSet("My presets"); // all twelve presets, as a .catl6a file
```

`Amp` is the usual entry point. It keeps the state of the amp current, and it calls `onChange` when
the state changes. Under it, `Session` is one conversation with the amp: it sends one command at a
time and waits for the reply. All the other exports are pure functions.

For how the parts operate together, read [docs/architecture.md](../docs/architecture.md).

> [!CAUTION]
> `Amp.save` and `Amp.writeSlot` write to the memory of the amp. The preset that was in the slot is
> lost. Make a copy with `Amp.exportSet` first.

## Files

| File                     | Contents                                                                       |
| ------------------------ | ------------------------------------------------------------------------------ |
| `src/data/catalyst60.ts` | The data: models, control change numbers, editor ids, scales of steps          |
| `src/amp.ts`             | The amp as an object: connect, follow, set, recall, save, preset and set files |
| `src/session.ts`         | One conversation with the amp over a `Transport`                               |
| `src/codec.ts`           | Editor protocol frames and their 7-bit packing                                 |
| `src/commands.ts`        | Editor protocol commands as data, and readers for the replies                  |
| `src/cc.ts`              | Main controls as MIDI control changes, in the sequence that the amp needs      |
| `src/settings.ts`        | Advanced settings: names, units, ranges, stored value to shown value and back  |
| `src/state.ts`           | The state of the amp from the values that it reports                           |
| `src/preset.ts`          | Catalyst Edit preset files (`.catl6p`)                                         |
| `src/set.ts`             | Catalyst Edit sets of twelve (`.catl6a`), with the zlib of the platform        |
| `src/bank.ts`            | Presets with drafts: saved and changed versions, rename, move, swap, copy      |
| `src/platform.d.ts`      | The only platform functions that the library uses                              |

## Work on it

Run `pnpm install` one time in the top folder of the repository. Then, in this folder:

```sh
pnpm check       # lint, types and tests
pnpm format      # correct the format and the lint findings
pnpm build       # make dist/, which the editor page uses
pnpm test:watch  # run the tests again after each change
```

The tools are TypeScript (strict), Biome and Vitest. For the tests, read
[docs/testing.md](../docs/testing.md#core-tests).

## Known limits

- **The amp serves one editor at a time.** After `Amp.connect()`, Catalyst Edit cannot connect. If you
  connect while Catalyst Edit is connected, Catalyst Edit loses its connection. Two programs at the
  same time give wrong values. Disconnect one program before you connect the other.
- **The amp must load a preset to read it.** `Amp.exportSet` makes each preset the current sound and
  reads it. This takes approximately 0.5 seconds for each preset, and you hear each preset.
- **Some units are different from Catalyst Edit.** The delay time is in milliseconds, where Catalyst
  Edit shows seconds. Some settings stay in percent.
