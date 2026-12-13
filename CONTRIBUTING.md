# Contributing to Cata

Thank you for your help. This guide tells you how to report a problem, how to prepare a change, and
which rules a change must obey.

## Report a problem

1. Look at the [open issues](https://github.com/tranhd95/cata/issues) first. Somebody can have the same
   problem.
2. Open a new issue with the **Bug report** form.
3. Give the amp model, the firmware version, the browser and the operating system. Cata is tested only
   on the Catalyst 60 and the Catalyst 100 with firmware 2.02, so this data is necessary.

Do not report a security problem in a public issue. Read [SECURITY.md](SECURITY.md).

**Do you have a Catalyst 200 or a CX model, or a different firmware?** Your report is very useful. Tell
us what Cata shows and what the amp does. Make a copy of your presets before you test (see
[docs/user-guide.md](docs/user-guide.md#files)).

## Propose a change

For a small fix, open a pull request.

For a large change, open an issue first. Describe the problem and your solution. Then we can agree on
the solution before you do the work.

## Prepare your computer

You need Node.js 22 and pnpm 10.

```sh
git clone https://github.com/tranhd95/cata.git
cd cata
pnpm install     # all the packages, and the git hooks
pnpm dev         # build the core, then start the editor at http://localhost:5173
```

You do not need an amp. Open <http://localhost:5173/?demo> to use the demo amp, or
<http://localhost:5173/?sim> to connect to it from the start screen. See
[docs/testing.md](docs/testing.md#the-simulated-amp).

## Make a change

1. Make a branch from `main`.
2. Make the change. Add or change the tests that examine it.
3. Run the checks:

   ```sh
   pnpm check                               # lint, types and unit tests of all packages
   pnpm --filter cata-web test:browsers     # the page in Chromium, Firefox and WebKit
   ```

4. Update the documentation if the change has an effect on it.
5. Open a pull request. Complete the form.

The git hooks run when you commit and push. Before a commit, Biome formats the staged files and the
type checker examines all packages. Before a push, the core tests run. Do not skip the hooks.

## Rules for a change

- **No runtime dependencies in `cata-core`.** The core uses only the functions that
  [`core/src/platform.d.ts`](core/src/platform.d.ts) declares. Browsers and Node have all of them.
- **No browser, Node or MIDI port code in `cata-core`.** The program that uses the core supplies a
  `Transport`. See [docs/architecture.md](docs/architecture.md#the-transport).
- **Few dependencies in `cata-web`.** The page ships one package: Preact. Use a function of the browser
  before you add a package. If you add a development tool, tell why in the pull request.
- **Keep the amp safe.** A change that writes to the amp must show the user what it changes before it
  writes. Tests that write to the amp go only in `web/e2e/*.amp.spec.ts`. CI does not run them.
- **Tested values only.** When you change a value in `core/src/data/catalyst60.ts` or in
  `core/test/golden.json`, tell in the pull request how you examined it on an amp: model, firmware and
  the steps.
- **No personal data.** Do not commit preset names, files or paths from your computer. The repository
  ignores `*.cmd` files and the presets that `pnpm test:amp` reads.

## Commits

- Make one commit for one topic.
- Write the first line as an instruction, in 72 characters or less. Example:
  `Check WebRTC between two browser contexts before pairing tests`.
- Under it, tell why you made the change, if the code does not show it.

## How to write text

Cata uses the rules of [ASD-STE100 Simplified Technical English](https://www.asd-ste100.org/) for the
documentation and for the text on the page. Users and contributors read English as a second language,
and short, clear sentences help them.

- Write short sentences. In a procedure, use 20 words or less. In a description, use 25 words or less.
- Write one instruction in each sentence. Start the instruction with the verb: "Close Catalyst Edit."
- Use the active voice: "Cata saves the preset", not "the preset is saved".
- Use one word for one thing. Do not use a different word for the same thing.
- Use a numbered list for steps that the user must do in sequence.
- Use **CAUTION** for a risk to the presets or the settings on the amp.

Use these words:

| Word          | Meaning                                                                              |
| ------------- | ------------------------------------------------------------------------------------ |
| amp           | The Catalyst amplifier                                                               |
| main device   | The device that is connected to the amp with a USB cable                             |
| remote        | A second device with a browser that controls the amp through the main device         |
| preset        | One of the twelve stored sounds, 1A to 6B                                            |
| Manual        | The mode where the amp plays the positions of its own knobs                          |
| draft         | Changes to a preset that are not saved on the amp                                    |
| library       | Presets that Cata keeps in the browser, not on the amp                               |
| set           | All twelve presets in one file (`.catl6a`)                                           |
| pairing       | In code and in technical documents: how a remote connects to the main device         |
| Catalyst Edit | The editor program from Line 6                                                       |

## Releasing

The maintainer makes the releases. The tag `vX.Y.Z` gives the version of a release. The root
`package.json` has the same number. The packages `core` and `web` have no version.

1. Make sure that the `## [Unreleased]` section of CHANGELOG.md tells all the changes.
2. In the top folder of the repository, run the release script:

   ```sh
   pnpm release 0.2.0
   ```

   The script stops if the version is not correct, if the working tree has changes, if the tag
   `v0.2.0` exists, or if the `[Unreleased]` section is empty. If all is correct, the script:

   - moves the notes under `## [0.2.0] - <date>`, and keeps an empty `[Unreleased]` section,
   - updates the links at the end of CHANGELOG.md,
   - sets the version in the root `package.json`,
   - commits `Release 0.2.0` and makes the annotated tag `v0.2.0`.

3. Examine the commit. The script does not push. To publish the release, push the commit and the tag:

   ```sh
   git push && git push origin v0.2.0
   ```

Between releases, each build shows the version that `git describe` gives, for example
`0.2.0-3-gf10fb01`. Read [docs/hosting.md](docs/hosting.md#the-version-of-a-build).

## License

Cata uses the [MIT License](LICENSE). When you send a contribution, you agree that it uses the same
license.
