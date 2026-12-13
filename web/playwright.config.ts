import { defineConfig, devices } from "@playwright/test";

// Two sets of tests:
//   panel  the page on its own; needs no amp and changes nothing. `panel` runs it in Chromium (quick, for
//          every day), `panel-firefox` and `panel-webkit` in the other two engines: `pnpm test:browsers`
//   amp    the page against a real amp on this computer. It loads presets and SAVES to them (with the
//          contents they already have), so run it on purpose: `pnpm test:amp`. Chromium only. It is in
//          the list only when it is named (`--project=amp`): a plain `playwright test` does not write to
//          an amp that happens to be plugged in.
/** A browser that has seen the welcome dialog already, so that it does not cover the page in tests. */
export const WELCOMED = {
	cookies: [],
	origins: [{ origin: "http://localhost:5173", localStorage: [{ name: "cata.welcome.seen", value: "1" }] }],
};

const named = (name: string) =>
	process.argv.some(
		(arg, i) => arg === `--project=${name}` || (arg === "--project" && process.argv[i + 1] === name),
	);
// The workers load this file again without the arguments, but they get the environment.
if (named("amp")) process.env.CATA_AMP_TESTS = "1";
const ampTests = process.env.CATA_AMP_TESTS === "1";

export default defineConfig({
	testDir: "e2e",
	outputDir: "e2e/.results",
	fullyParallel: false,
	workers: 1, // there is one amp
	reporter: [["list"]],
	use: {
		baseURL: "http://localhost:5173",
		viewport: { width: 1280, height: 900 },
		permissions: ["midi", "midi-sysex"],
		trace: "retain-on-failure",
	},
	projects: [
		{
			name: "panel",
			testMatch: /.*\.panel\.spec\.ts/,
			// Without MIDI permission: the page must not depend on whether an amp is plugged in here.
			use: { permissions: [], storageState: WELCOMED },
		},
		{
			name: "panel-firefox",
			testMatch: /.*\.panel\.spec\.ts/,
			use: {
				...devices["Desktop Firefox"],
				viewport: { width: 1280, height: 900 },
				permissions: [],
				storageState: WELCOMED,
			},
		},
		{
			// The engine of Safari and of every browser on an iPhone. Close to Safari, not Safari itself.
			name: "panel-webkit",
			testMatch: /.*\.panel\.spec\.ts/,
			use: {
				...devices["Desktop Safari"],
				viewport: { width: 1280, height: 900 },
				permissions: [],
				storageState: WELCOMED,
			},
		},
		...(ampTests
			? [{ name: "amp", testMatch: /.*\.amp\.spec\.ts/, timeout: 240_000, use: { storageState: WELCOMED } }]
			: []),
	],
	webServer: {
		command: "pnpm dev --port 5173 --strictPort",
		url: "http://localhost:5173",
		reuseExistingServer: true,
		// The pairing server trusts X-Forwarded-For, so that a test can put two devices on two networks
		// (pair.near.panel.spec.ts). A request without the header counts as before. A server that runs
		// already is used as it is: start it with TRUST_PROXY=1 for those tests.
		env: { TRUST_PROXY: "1" },
	},
});
