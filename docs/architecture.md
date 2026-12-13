# Architecture

This document tells how the parts of Cata operate together. It is for developers who change Cata, or
who use `cata-core` in a different program.

- [Overview](#overview)
- [Packages](#packages)
- [The transport](#the-transport)
- [How Cata communicates with the amp](#how-cata-communicates-with-the-amp)
- [State, presets and drafts](#state-presets-and-drafts)
- [The remote (pairing)](#the-remote-pairing)
- [Design files](#design-files)

## Overview

```mermaid
flowchart LR
    amp["Catalyst 60"] <-->|USB MIDI| transport["Web MIDI transport<br/>web/src/webmidi.ts"]
    transport <--> core["cata-core<br/>Session, Amp"]
    core <--> page["Editor page<br/>web/src/ui"]
    page <-->|WebRTC data channel| remote["Remote<br/>web/src/pair"]
    page -.-|one offer, one answer| server["Pairing server<br/>web/server/signal.ts"]
    remote -.-|one offer, one answer| server
```

The main device has the USB connection to the amp. `cata-core` makes and reads the messages of the
amp. The editor page shows the state of the amp and sends the changes of the user. A remote sends its
requests to the page on the main device, and the main device sends them to the amp.

## Packages

The repository is one pnpm workspace with two packages.

| Package     | Contents                                                                  | Runtime dependencies |
| ----------- | ------------------------------------------------------------------------- | -------------------- |
| `cata-core` | The protocol of the amp, the data about the amp, preset and set files     | None                 |
| `cata-web`  | The editor page, the Web MIDI transport, pairing, and a small Node server | Preact               |

`cata-web` uses `cata-core` from the repository (`workspace:*`). Thus a change to the core is tested
with the page in the same run. Build the core before you start the page: `pnpm dev` and `pnpm check`
in the top folder do this for you.

`cata-core` uses no browser, Node or MIDI port functions. It uses only the timers, the text encoder and
decoder, and the compression streams that [`core/src/platform.d.ts`](../core/src/platform.d.ts)
declares. Browsers and Node 22 have all of them.

## The transport

The program that uses `cata-core` supplies a `Transport` (in
[`core/src/session.ts`](../core/src/session.ts)):

```ts
interface Transport {
	send(message: Uint8Array): void | Promise<void>;
	onMessage(listener: (message: Uint8Array) => void): () => void; // returns a function that stops listening
}
```

A transport must obey two rules:

1. `send` sends one complete MIDI message.
2. `onMessage` gives each complete message from the amp to the listener. A system exclusive message
   must arrive complete, not in parts.

Thus any MIDI connection can be a transport: Web MIDI, a MIDI library for Node, Bluetooth MIDI or a
test double. The page uses Web MIDI ([`web/src/webmidi.ts`](../web/src/webmidi.ts)). On Linux, Web MIDI
uses the ALSA sequencer (`/dev/snd/seq`). The demo and the page tests use a simulated amp
([`web/src/simAmp.ts`](../web/src/simAmp.ts)) that has its own transport.

## How Cata communicates with the amp

Cata uses two kinds of messages.

| Kind                     | Used for                                                            | Files                                   |
| ------------------------ | ------------------------------------------------------------------- | --------------------------------------- |
| Standard MIDI messages   | The main controls (control changes), preset recall (program change) | `cc.ts`                                 |
| Editor protocol messages | Read and write all values, names, the current preset, and save      | `codec.ts`, `commands.ts`, `session.ts` |

Line 6 documents the standard MIDI messages for the Catalyst. The editor protocol uses system
exclusive messages.

These rules apply to the editor protocol:

- **One editor at a time.** The amp serves one editor session. A new session stops the old one.
- **One command at a time.** `Session` sends a command and waits for the reply before it sends the next
  command.
- **Keep-alive.** The amp reports changes for approximately 5 seconds after a command. Thus `Amp` sends
  a command each 3 seconds (`keepAliveMs`). Then the reports of the amp continue.
- **Reports.** When you turn a knob or select a preset on the amp, the amp sends a report. `Amp` reads
  it and updates its state.
- **Sequence.** A new effect model sets its settings to their default values. Thus Cata sends a model
  change before the other values (`toneToControlChanges` in `cc.ts`).
- **A preset must be loaded to be read.** The amp reads only the current sound. To read a preset, Cata
  must load it first.
- **Manual.** In Manual, a value from Cata replaces the value of a knob until the knob moves on the amp.
  A read gives the sound, not the position of the knob.

The expected bytes of all messages are in [`core/test/golden.json`](../core/test/golden.json). For the
exact form of each message, read `codec.ts` and `commands.ts`.

## State, presets and drafts

| Part       | File                    | Contents                                                                 |
| ---------- | ----------------------- | ------------------------------------------------------------------------ |
| `AmpState` | `core/src/state.ts`     | All values of the current sound, made from the reports of the amp        |
| `Amp`      | `core/src/amp.ts`       | Connect, follow the reports, set, recall, save, files. Calls `onChange`. |
| Bank       | `core/src/bank.ts`      | Pure functions for presets with a saved version and a draft              |
| Store      | `web/src/ui/store.ts`   | The state of the page, and the actions that change it                    |
| Manager    | `web/src/ui/manager.ts` | When to read from the amp, when to write, drafts and the library         |
| Storage    | `web/src/ui/storage.ts` | The drafts and the library in IndexedDB                                  |

Each preset is an `Entry` with a `saved` sound and an optional `draft` sound. A preset is edited when
the draft is different from the saved sound (`isEdited`). Save and discard make a new entry
(`afterSave`, `afterDiscard`). Move, swap and copy are also pure functions. The page keeps the entries
in IndexedDB, so the drafts stay after the page closes.

A different editor can change a preset while Cata is not connected. Cata then finds a sound on the amp
that is not the saved sound and not the draft. In this case, Cata takes the sound of the amp as the
saved version. Thus Cata does not show a false draft.

## The remote (pairing)

The page calls this function **Remote control**. The code and this document call the connection
**pairing**. The main device (a computer, or an Android device) is the host. It keeps the `Amp` and
the Web MIDI connection. The remote, any device with a browser, uses a remote amp that has the same
interface, and sends each request to the main device over a WebRTC data channel.

The main device owns the 12 slots: their drafts, their saved copies, and which preset is current. It
sends them to the remote after each change (`SharedPresets` in `link.ts`). On the remote, each change
to a slot (select, save, discard, rename, move, copy, read all, write all) goes to the preset manager
of the main device (`forRemote` in `manager.ts`). The manager does one task at a time, so two devices
cannot save at the same time. Messages and errors go back to the device that asked.

Each browser keeps its own library (`web/src/ui/storage.ts`). When the remote plays a preset from its
library, it tells the main device, which then has no current preset. Thus the main device does not
take the sound as a draft of a slot, and the remote keeps the draft of its library preset.

Sync of the libraries (`web/src/ui/sync.ts`) runs on the device where you select it. It gets the saved
presets of the other device's library, and compares them by settings, not by name. It sends the presets
that the other device does not have, and adds the presets that it does not have. `addToLibrary` gives a
number to a name that is taken. Sync deletes nothing. The library calls do not need the amp. The remote
asks with `presets.libraryList` and `presets.libraryAdd`. The main device asks the remote with an `ask`
message, and the remote replies with an `answer` message (`askRemote` in `host.ts`).

| File                                                  | Contents                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------- |
| [`web/src/pair/link.ts`](../web/src/pair/link.ts)     | The WebRTC connection, the data channel and its messages      |
| [`web/src/pair/host.ts`](../web/src/pair/host.ts)     | The main device: the code, the requests of the remote         |
| [`web/src/pair/remote.ts`](../web/src/pair/remote.ts) | The remote: an amp that is on the main device                 |
| [`web/src/pair/near.ts`](../web/src/pair/near.ts)     | A device that the main device can find nearby                 |
| [`web/src/ui/sync.ts`](../web/src/ui/sync.ts)         | Sync of the two libraries                                     |
| [`web/server/signal.ts`](../web/server/signal.ts)     | The pairing server: one offer and one answer, devices nearby  |

This is the sequence:

1. The main device asks the server for a room. The server gives a long random id and a six-digit code.
   The room stays open for ten minutes.
2. The main device shows the id in a QR code, and the six-digit code as text.
3. The remote sends its WebRTC offer to the room, with the id or the code. Only the first remote can
   enter.
4. The main device sends its answer. The two browsers then connect directly.
5. After that, all messages go over the data channel. The server does not see them.

The connection uses no STUN or TURN server (`iceServers: []`). Thus it operates only on the local
network.

Security:

- Nobody can guess the long id. A person can guess the six-digit code. Thus, after ten wrong codes
  from one address, the server refuses that address for ten minutes.
- When the connection stops, the main device opens a room with an id that only the two devices know.
  The remote uses it to connect again. A new code is not necessary. A room under that id that is still
  open can be replaced only with its key, so the remote cannot take the place of the main device.
- The server limits the rooms: 500 in all, 20 from one address, and four waiting requests in one room.
- A reload of the tab on the main device keeps the pairing. A close of the tab stops it.

### Devices nearby

The main device can also find the remote, as Bluetooth pairing does:

1. A device that shows the start sheet (no amp, not a remote, page visible) registers a presence on
   the server, with a label such as "iPhone · K7Q2". The four characters tell two devices of the same
   kind apart. The device then waits for an invite with a long poll.
2. While "Remote control" waits with its room open, the main device asks the server every two seconds
   for the presences in its network group. It shows them under "Devices nearby".
3. The user clicks **Pair** on the main device. The server gives the room id to that one presence.
4. The device asks its user. **Accept** opens the usual pairing link with that room id (`#pair=<id>`),
   and the sequence above continues. **Decline** tells the main device.

The network group is the address that the server sees (`bucket()` in `signal.ts`): the exact public IPv4
address, or the first four parts (the /64) of an IPv6 address. All private and loopback addresses are
one group, so that a server on the local network works. The server never sends a group to a client.

Security:

- The group is only a hint. A different person on the same public address (a café, an office, a mobile
  network) can see the label of a device. The label contains only the kind of device and four random
  characters.
- Two people agree before a remote connects: the owner of the amp clicks **Pair** on the main device,
  and the user of the device clicks **Accept**. Only the invited device gets the room id.
- A presence stays for 40 seconds after its last poll. A tab removes its presence when the start sheet
  closes or the tab closes. The server keeps presences only in memory.
- The server limits the presences: 500 in all, 20 in one group, eight in one list, and ten invites
  from one room.

## Design files

`DESIGN.md` and `PRODUCT.md` in the top folder are inputs for Impeccable, the design tool that made the
page. `DESIGN.md` contains the design tokens and the rules for the visual design. `PRODUCT.md` contains
the users and the aims of the product. The `.impeccable/` folders contain the data of the tool. Keep
these files in the top folder, because the tool reads them there.
