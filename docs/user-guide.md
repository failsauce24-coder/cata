# User guide

This guide tells you how to use Cata with a Line 6 Catalyst 60, 100 or 200.

- [Before you start](#before-you-start)
- [Try the demo amp](#try-the-demo-amp)
- [Connect the amp](#connect-the-amp)
- [Linux](#linux)
- [Change the sound](#change-the-sound)
- [Presets and drafts](#presets-and-drafts)
- [Library](#library)
- [Files](#files)
- [Use a second device as a remote](#use-a-second-device-as-a-remote)
- [Install Cata as an app](#install-cata-as-an-app)
- [Limits](#limits)
- [Problems and solutions](#problems-and-solutions)

## Before you start

You need:

- A Catalyst 60, 100 or 200 with firmware 2.02. Cata is tested only on the Catalyst 60 and the
  Catalyst 100. The Catalyst 200 has the same MIDI table, so Cata should work with it, but nobody has
  tested it. With a different firmware, Cata can show or send wrong values.
- A USB cable.
- A computer with Chrome or Edge, or an Android phone or tablet with Chrome. This is the main device:
  it connects to the amp with the USB cable.
- Optional: a second device with a browser, to use as a [remote](#use-a-second-device-as-a-remote).
  Any phone, tablet or computer with a modern browser can be a remote.

> [!IMPORTANT]
> **Use one editor at a time.** The amp serves one editor. Before you connect, close Catalyst Edit,
> other tabs of Cata and other programs that use the amp. Two editors at the same time give wrong
> values. A [remote](#use-a-second-device-as-a-remote) is not a second editor: it goes through Cata on
> the main device.

## Try the demo amp

You can try Cata without an amp. The demo uses a simulated Catalyst 60 that runs in your browser. It
operates in all browsers.

1. Open Cata, for example [usecata.app](https://usecata.app).
2. On the start screen, click **Try a demo amp**.

Cata connects to the simulated amp at once. The controls, presets, drafts, library and files operate as
with a real amp.

- Nothing in the demo goes to a real amp. The demo keeps its presets, drafts and library apart from the
  real ones.
- To stop the demo, click **Leave demo** in the header, or **Leave the demo** below it. The start
  screen then tells you that you left the demo.
- To open the demo from a link, add `?demo` to the address of Cata.

## Connect the amp

1. Close Catalyst Edit.
2. Connect the amp to the main device with a USB cable.
3. Make sure that the amp is on.
4. Open Cata in Chrome or Edge on a computer, or in Chrome on Android.
5. On the start screen, click the amp.
6. When the browser asks, allow MIDI.

Cata reads all the values from the amp. Then it shows the current preset.

The start screen shows the model and the firmware of the amp. If it shows **Not tested**, the amp is
different from the amps that Cata is tested on: a Catalyst 200, or a different firmware. The page
then shows a warning. Cata can then show or send wrong values. Make a copy of your presets before you
save (see [Files](#files)).

To stop the connection, click **Disconnect** in the header. Then you can open Catalyst Edit.

## Linux

Catalyst Edit, the editor from Line 6, has no version for Linux. Cata works on Linux without Windows,
Wine or a virtual machine. Cata is tested on Pop!_OS. There, the amp works with no driver to install.

Use Chrome, Chromium or Edge on the main device. These browsers have Web MIDI on Linux. You do not need
a browser flag for SysEx. Allow MIDI when the browser asks. A Linux device can also be a
[remote](#use-a-second-device-as-a-remote) in any modern browser.

Linux needs these parts:

- **The USB audio driver.** The kernel driver `snd-usb-audio` handles the USB MIDI interface of the
  amp. This driver is part of the Linux kernel, and the distributions include it. It loads
  automatically when you connect the amp. You do not install a driver from Line 6.
- **The ALSA sequencer.** The module `snd-seq` supplies `/dev/snd/seq`. The module `snd-seq-midi`
  connects the MIDI port of the amp to the sequencer. Most distributions load these modules
  automatically. If the modules are not loaded, load them with `sudo modprobe snd-seq snd-seq-midi`.
- **Access to the device files.** On most distributions, the desktop session gives the user access to
  `/dev/snd/seq`. If the user has no access, add the user to the `audio` group and log in again.

You do not need PipeWire, PulseAudio or JACK for Cata. Chrome uses the ALSA sequencer directly.

A sandboxed browser needs more access:

- A Snap browser needs the `alsa` interface. It gives access to `/dev/snd/*`.
- A Flatpak browser needs `--device=all`. The Chromium Flatpak on Flathub has this permission.

To check that Linux sees the amp:

1. Connect the amp to the main device with a USB cable.
2. Make sure that the amp is on.
3. Run `lsusb`. The list must show a line with `0e41` for Line 6.
4. Run `amidi -l`. The list must show the amp as a MIDI port.
5. Run `aconnect -l`. The list must show the amp as a client.

Cata looks for a MIDI port name that contains "catalyst". If the commands show the amp but Cata does
not find it, allow MIDI in the browser.

## Change the sound

- **Knobs.** Drag a knob up or down. Or select the knob and push the arrow keys.
- **Explanations.** Put the pointer on a control to see what it does.
- **Advanced settings.** Each effect has more settings. Open the advanced settings of the effect to
  see them.
- **Undo.** Push Ctrl+Z (Cmd+Z on a Mac) to undo the last change.
- **Changes on the amp.** When you turn a knob or select a preset on the amp, Cata shows the change.
- **When the amp is busy.** To load, read or save a preset, the amp needs approximately one second or
  more. Meanwhile, the readout tells what the amp does and shows a moving bar, and the controls are
  locked.

### Manual

In Manual, the amp plays the positions of its own knobs. A change in Cata replaces the value of that
knob until you turn the knob on the amp. Thus a knob on the amp can point to a different value than
the sound. Cata always shows the sound.

## Presets and drafts

The amp has twelve presets, 1A to 6B, and Manual. The presets are in the list at the side of the page.

When you change a preset, Cata keeps the change as a draft:

- Cata marks the preset as not saved.
- Each changed control shows the saved value. Click the saved value, or double-click the knob, to go
  back to it.
- You can select a different preset and come back. The draft stays.
- The drafts stay after you close the page.

To keep or remove the changes to the current preset:

1. Click the readout of the preset in the header. Cata shows a list of the changes.
2. Click **Save** to write the changes to the amp, or **Discard** to go back to the saved preset.

To keep or remove the changes to all presets, click **Save all** or **Discard all** above the list of
presets. Before Cata saves, it shows the changes for each preset.

To rename, copy or save one preset, open its menu (**Rename, copy, save…**). To move or swap presets,
drag a preset to a different position in the list.

> [!CAUTION]
> When you save, the amp replaces the preset in that slot. You cannot get the old preset back. Before
> you make large changes, click **Export all** to save all twelve presets in a file. See [Files](#files).

## Library

The library keeps presets in the browser, not on the amp. Use it for presets that you do not need on
the amp now.

- To keep a copy, drag a preset from the amp to the library. Or open the menu of the preset and click
  **Copy to library**.
- To put a preset from the library on the amp, use **Put a copy in a slot**.
- To add presets from a file, click **Add from file**. It accepts a preset file (`.catl6p`) and a
  library file that Cata exported.
- To save the library in a file, click **Export library**.
- With a remote, each device has its own library. To make the two the same, see
  [Sync the libraries](#sync-the-libraries).

> [!CAUTION]
> The browser can delete the library, for example when you clear the data of the site. Click
> **Export library** to keep a copy in a file.

## Files

Cata opens and saves the files of Catalyst Edit:

| File      | Contents                    |
| --------- | --------------------------- |
| `.catl6p` | One preset                  |
| `.catl6a` | A set of all twelve presets |

Catalyst Edit can open the files that Cata saves, and Cata can open the files that Catalyst Edit saves.

- To save one preset, open its menu and click **Export as file**.
- To save all twelve presets, click **Export all**.
- To replace all twelve presets with the presets from a set file, click **Import all…**. Cata shows
  the presets in the file before it writes them.

To save a set, Cata must load each preset on the amp and read it. This takes approximately 6 seconds
for the 12 presets. You hear each preset while Cata reads it.

### Save to Google Drive, Dropbox or a different app

On a phone or a tablet, an export opens the share sheet of the device. Select Google Drive, Dropbox,
Files, email or a different app. You do not sign in to Cata for this: the app uses its own sign-in. On
a computer, the file downloads.

Chrome, and the browsers made from it, can share only some types of file. Thus on these browsers the
name of the shared file gets `.txt` at the end, for example `Clean Sparkle.catl6p.txt`. The contents
do not change.

- Cata opens these files: **Add from file** and **Import all** accept `.txt` files.
- To open such a file in Catalyst Edit, first remove `.txt` from its name.

## Use a second device as a remote

A remote is a second device with a browser that controls the amp: a phone, a tablet or a different
computer. The main device keeps the USB connection to the amp. The remote controls the amp through the
main device. The remote gets the full page: it can do all the things that the main device can do.

The two roles need different browser functions:

- **The main device needs Web MIDI:** Chrome or Edge on a computer, or Chrome on Android.
- **The remote needs only WebRTC,** which all modern browsers have. Thus any device with a modern
  browser can be a remote. We test Chrome, Edge, Firefox and Safari.

To start a remote with a device nearby:

1. On the second device, open Cata. Keep the start screen open. It shows the name of the device, for
   example **iPhone · K7Q2**.
2. On the main device, connect the amp.
3. On the main device, click **Remote control**. Under **Devices nearby**, Cata shows the devices on
   the same network that show the start screen.
4. Find the name of the second device, and click **Pair**.
5. On the second device, select **Accept**.
6. Keep the tab of Cata open on the main device.

To start a remote with a code:

1. On the main device, connect the amp.
2. On the main device, click **Remote control**. Cata shows a QR code and a six-digit code.
3. On the second device, scan the QR code. As an alternative, open Cata on the second device, find
   **Use as a remote** on the start screen, type the six digits and select **Join**.
4. Keep the tab of Cata open on the main device.

Use the code when the second device is not under **Devices nearby**. For example, a guest Wi-Fi, a VPN
or a mobile network can put the two devices on different addresses.

The two devices must be on the same Wi-Fi network. Turn off a VPN, or exclude the browser from it. The
connection goes directly between the two browsers. No server relays it.

- One remote can be connected at a time.
- A code operates one time, for ten minutes.
- Show the code only to your own devices. The main device shows the name of the remote.
- Select **Accept** only if you clicked **Pair** on your own main device. Other people on the same
  network can see the name of your device and ask. Nothing connects until you select **Accept**.
- If the connection stops, or a tab loads again, the remote connects again automatically. The tab on
  the main device must stay open.
- To stop the remote, click **Stop remote** on the remote or on the main device.

### Use the two devices at the same time

You can use the main device and the remote at the same time. A change on one device goes to the amp,
and the other device shows it immediately. A preset that you select on one device also shows on the
other device.

- **The 12 presets on the amp:** the main device keeps their drafts. Both devices show the same
  drafts. You can save, discard, rename, move and copy presets on either device. The main device does
  one task at a time: if it is busy, the other device waits.
- **The library:** each device keeps its own library, in its own browser. The remote shows its own
  library, not the library of the main device. You can copy a preset from the remote's library into a
  slot on the amp. To make the two libraries the same, use **Sync**.

### Sync the libraries

**Sync** makes the library of the remote and the library of the main device the same. Each device gets
the presets that only the other device has.

- When the remote connects and the two libraries are different, the remote asks if you want to sync
  them. It shows the presets that each device gets. Select **Sync** or **Not now**. To stop the question, select **Don't ask again**.
- To sync at a different time, select the button under the library: **Sync with the main device** on
  the remote, or **Sync with the remote** on the main device.

Rules:

- Two presets with the same settings are the same preset, also if their names are different. Sync
  does not copy them.
- If a different preset has the same name, the copy gets a number, for example “Blues Lead (2)”.
  Nothing is replaced.
- Sync copies only saved presets. A draft stays on its device.
- Sync does not delete. If you delete a preset on one device, the next sync copies it back from the
  other device. To remove a preset from both libraries, delete it on both devices.

## Install Cata as an app

You do not have to install Cata. But you can install it from [usecata.app](https://usecata.app), or from
a different site that uses HTTPS. Then Cata opens in its own window, with its own icon.

- **Chrome or Edge on a computer:** in the address bar, click the install icon.
- **Chrome on Android:** open the menu, then select **Add to Home screen** or **Install app**.
- **Safari on iPhone or iPad:** select **Share**, then **Add to Home Screen**.

## Limits

- Cata is tested only on the Catalyst 60 and the Catalyst 100 with firmware 2.02. The Catalyst CX 60
  and CX 100 answer as the Catalyst 60 and 100, so they very likely work. The Catalyst 200 and CX 200
  should work. Nobody has tested these models.
- The amp serves one editor at a time.
- The amp must load a preset to read it. Thus you hear each preset when Cata saves a set.
- Some units are different from Catalyst Edit. The delay time is in milliseconds, where Catalyst Edit
  shows seconds. Some settings stay in percent.
- To connect to the amp directly, the browser must have Web MIDI. A browser without Web MIDI can
  control the amp only as a remote.
- The library is not shared between the main device and the remote. Use **Sync** to make the two the
  same.

## Problems and solutions

| Problem                                        | Possible cause                                          | Solution                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Cata does not find the amp.                    | A different program uses the amp.                       | Close Catalyst Edit, other tabs of Cata and other MIDI programs. Open the start screen again. |
|                                                | The browser has no MIDI permission.                     | Allow MIDI in the site settings of the browser. Load the page again.                          |
|                                                | The cable or the power.                                 | Make sure that the amp is on. Use a different USB cable or port.                              |
|                                                | The user has no access to `/dev/snd/seq`.               | Give the user access to `/dev/snd/seq`. See [Linux](#linux).                                  |
|                                                | The ALSA sequencer modules are not loaded.              | Load `snd-seq` and `snd-seq-midi`. See [Linux](#linux).                                       |
|                                                | The Snap or Flatpak browser cannot use sound devices.   | Give the browser access to the sound devices. See [Linux](#linux).                            |
| Cata shows "The amp was disconnected."         | The USB connection stopped.                             | Examine the cable. Click **Reconnect**.                                                       |
| The values on the page are wrong.              | Two editors used the amp at the same time.              | Close the other editor. Click **Read from amp**.                                              |
| A knob on the amp points to a different value. | The amp is in Manual, and you changed the knob in Cata. | This is correct. Cata shows the sound. See [Manual](#manual).                                 |
| The remote does not connect.                   | The devices are on different networks, or a VPN is on.  | Connect both devices to the same Wi-Fi network. Turn off the VPN.                             |
|                                                | The code is not valid.                                  | Codes operate one time, for ten minutes. Click **Remote control** again for a new code.       |
