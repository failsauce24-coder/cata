import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { WELCOMED } from "../playwright.config.ts";
import { phoneOf } from "./devices.ts";

// Pairing two tabs on this computer: one plays the computer, the other a phone. No amp is needed.

/** The phones a test opened, closed after it so that their connections do not run on. */
const phones: BrowserContext[] = [];
test.afterEach(async () => {
	for (const context of phones.splice(0)) await context.close();
});

async function phone(browser: Browser, url = "/"): Promise<Page> {
	const name = browser.browserType().name();
	const context = await browser.newContext({
		...phoneOf(name),
		baseURL: "http://localhost:5173",
		storageState: WELCOMED,
	});
	phones.push(context);
	const page = await context.newPage();
	await page.goto(url);
	return page;
}

/** Open the pairing dialog on the computer; the link in its QR code, and its six-digit code. */
async function startPairing(computer: Page): Promise<{ link: string; code: string }> {
	await computer.goto("/");
	await computer
		.getByRole("dialog", { name: "How do you want to start?" })
		.getByRole("button", { name: "Close", exact: true })
		.click();
	return pairAgain(computer);
}

/** Show a new code on the computer, as "Remote control" does. */
async function pairAgain(computer: Page): Promise<{ link: string; code: string }> {
	// "Remote control" shows once an amp is connected; there is none here, so start it the way it would.
	await computer.evaluate(async () => {
		const url =
			performance
				.getEntriesByType("resource")
				.map((entry) => entry.name)
				.find((name) => name.includes("/src/pair/host.ts")) ?? "/src/pair/host.ts";
		const host = (await import(/* @vite-ignore */ url)) as { startPairing: () => Promise<void> };
		void host.startPairing();
	});
	const qr = computer.locator(".pairwait .qr");
	await expect(qr).toHaveAttribute("data-link", /#pair=[0-9a-f]{32}$/);
	await expect(qr.locator("path")).toHaveAttribute("d", /^M/);
	const code = ((await computer.locator(".paircode").textContent()) ?? "").replace(/\s/g, "");
	expect(code).toMatch(/^\d{6}$/);
	return { link: (await qr.getAttribute("data-link")) ?? "", code };
}

// Pairing needs WebRTC between two separate browser contexts on this computer, as the computer's tab
// and the phone are. Some browser builds cannot do that here: on Windows, Playwright's WebKit has no
// WebRTC and its Firefox finds no address on a localhost page; on Linux, WebKit hides its address behind
// a .local name that another context cannot resolve. Real phones and computers on one Wi-Fi resolve those
// names. Where it cannot work, the tests are skipped, not failed. It is found out once per browser.
let reachable: Promise<boolean> | null = null;

async function webrtcBetweenContexts(browser: Browser): Promise<boolean> {
	const contexts = [await browser.newContext(), await browser.newContext()];
	try {
		const [a, b] = await Promise.all(
			contexts.map(async (context) => {
				const page = await context.newPage();
				await page.goto("http://localhost:5173/");
				return page;
			}),
		);
		if (!a || !b) return false;
		const has = await a.evaluate(() => typeof RTCPeerConnection !== "undefined");
		if (!has) return false;
		// Each side gathers its addresses first, so that one description carries them all, as pairing does.
		const offer = await a.evaluate(async () => {
			const w = window as unknown as { probe: RTCPeerConnection; opened: Promise<boolean> };
			w.probe = new RTCPeerConnection({ iceServers: [] });
			const channel = w.probe.createDataChannel("probe");
			w.opened = new Promise((resolve) => {
				setTimeout(() => resolve(false), 8000);
				channel.onopen = () => resolve(true);
			});
			await w.probe.setLocalDescription();
			await new Promise((resolve) => setTimeout(resolve, 1500));
			return JSON.stringify(w.probe.localDescription);
		});
		const answer = await b.evaluate(async (offer) => {
			const w = window as unknown as { probe: RTCPeerConnection };
			w.probe = new RTCPeerConnection({ iceServers: [] });
			await w.probe.setRemoteDescription(JSON.parse(offer));
			await w.probe.setLocalDescription();
			await new Promise((resolve) => setTimeout(resolve, 1500));
			return JSON.stringify(w.probe.localDescription);
		}, offer);
		return await a.evaluate(async (answer) => {
			const w = window as unknown as { probe: RTCPeerConnection; opened: Promise<boolean> };
			await w.probe.setRemoteDescription(JSON.parse(answer));
			return w.opened;
		}, answer);
	} catch {
		return false;
	} finally {
		for (const context of contexts) await context.close();
	}
}

test.beforeEach(async ({ browser, page }, testInfo) => {
	// A test that never connects the two needs only WebRTC itself.
	if (testInfo.title.startsWith("cancelling")) {
		await page.goto("/");
		const has = await page.evaluate(() => typeof RTCPeerConnection !== "undefined");
		test.skip(!has, "This browser build has no WebRTC.");
		return;
	}
	reachable ??= webrtcBetweenContexts(browser);
	test.skip(!(await reachable), "Two browser contexts here cannot reach each other over WebRTC.");
});

const pairedPhone = (handset: Page) =>
	expect(handset.locator("#status")).toHaveText("The main device is not connected to the amp.", {
		timeout: 20_000,
	});

test("the phone that opens the QR link is in at once; it comes back after a reload, and unpairs", async ({
	page,
	browser,
}) => {
	const computer = page;
	const { link } = await startPairing(computer);
	const handset = await phone(browser, link);

	// no question anywhere: the code was the proof
	await pairedPhone(handset);
	await expect(handset.locator(".pairsheet")).toHaveCount(0);
	await expect(computer.locator("#pair")).toContainText("Remote: Android phone");
	expect(new URL(handset.url()).hash).toBe(""); // the code is used up

	// a reload of the phone reconnects on its own
	await handset.reload();
	await pairedPhone(handset);
	await expect(computer.locator("#pair")).toContainText("Remote: Android phone");

	// unpairing on the computer tells the phone, which offers no pointless "Try again"
	await computer.locator("#pair").click();
	await computer.getByRole("button", { name: "Stop remote" }).click();
	await expect(handset.getByRole("dialog")).toContainText("The main device stopped the remote");
	await expect(handset.getByRole("button", { name: "Try again" })).toHaveCount(0);
	await expect(computer.locator("#pair")).toHaveCount(0); // without an amp here, there is nothing to pair

	// a used code does not work twice
	const late = await phone(browser, link);
	await expect(late.getByRole("dialog")).toContainText("expired or was already used");
});

test("a phone pairs by typing the six digits; a reload of the computer's tab keeps the pairing", async ({
	page,
	browser,
}) => {
	const computer = page;
	const { code } = await startPairing(computer);

	// a phone with no amp of its own offers to pair with a computer, on its start sheet
	const handset = await phone(browser);
	const start = handset.getByRole("dialog", { name: "How do you want to start?" });
	await expect(start.getByRole("region", { name: "Use as a remote" })).toBeVisible();
	await start.getByLabel("Code from the main device").fill(code);
	await handset.getByRole("button", { name: "Join", exact: true }).click();
	await pairedPhone(handset);
	await expect(computer.locator("#pair")).toContainText("Remote: Android phone");

	// the computer's tab reloads: the phone gets back in on its own
	await computer.reload();
	await expect(computer.locator("#pair")).toContainText("Remote: Android phone", { timeout: 20_000 });
	await expect(handset.locator(".pairsheet")).toHaveCount(0);
	await computer
		.getByRole("dialog", { name: "How do you want to start?" })
		.getByRole("button", { name: "Close", exact: true })
		.click(); // the amp would be connected here

	// after unpairing, the phone pairs again with a new typed code
	await computer.locator("#pair").click();
	await computer.getByRole("button", { name: "Stop remote" }).click();
	await expect(handset.getByRole("dialog")).toContainText("The main device stopped the remote");
	const { code: again } = await pairAgain(computer);
	await handset.getByLabel("Code from the main device").fill(again);
	await handset.getByRole("button", { name: "Join", exact: true }).click();
	await pairedPhone(handset);
});

test("cancelling on the computer closes the code", async ({ page, browser }) => {
	const computer = page;
	const { link } = await startPairing(computer);
	await computer.getByRole("button", { name: "Cancel" }).click();
	await expect(computer.locator(".pairsheet")).toHaveCount(0);
	const handset = await phone(browser, link);
	await expect(handset.getByRole("dialog")).toContainText("expired or was already used");
});

test("the main device keeps the drafts: a save or a discard on the remote shows on both", async ({
	page,
	browser,
}) => {
	test.setTimeout(90_000); // the simulated amp saves at the speed of the real one
	const computer = page;
	await computer.goto("/?sim");
	await computer.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(computer.locator("#status")).toContainText("Connected");
	await computer.locator("#pair").click();
	const qr = computer.locator(".pairwait .qr");
	await expect(qr).toHaveAttribute("data-link", /#pair=[0-9a-f]{32}$/);

	// a remote with a large screen, so that its preset list shows
	const context = await browser.newContext({ baseURL: "http://localhost:5173", storageState: WELCOMED });
	phones.push(context);
	const remote = await context.newPage();
	await remote.goto((await qr.getAttribute("data-link")) ?? "");
	await expect(computer.locator("#pair")).toContainText("Remote:", { timeout: 20_000 });

	const edited = (on: Page) => on.locator(".side .pmain.edited");
	const gain = (on: Page) => on.locator(".knob[data-key=gain]");
	// the same number of drafts on both, once neither is busy with the amp
	const both = async (count: number) => {
		for (const on of [computer, remote]) {
			await expect(on.locator("#side")).not.toHaveAttribute("data-busy", "yes", { timeout: 20_000 });
			await expect(edited(on)).toHaveCount(count, { timeout: 10_000 });
		}
	};
	const raise = async (on: Page) => {
		await gain(on).focus();
		for (let i = 0; i < 5; i++) await on.keyboard.press("ArrowUp");
	};
	await expect(gain(remote)).toHaveAttribute("aria-valuetext", "25 %");

	// a change on the remote is a draft on both; Save all on the remote saves it for both
	await raise(remote);
	await both(1);
	await remote.locator("#save-all").click();
	await remote.locator("#modal button.apply").click();
	await both(0);

	// a change on the main device, discarded on the remote: both go back to the saved 30 %
	await raise(computer);
	await both(1);
	await remote.locator(".pundo").first().click();
	await remote.locator("#modal button.apply").click();
	await both(0);
	await expect(gain(computer)).toHaveAttribute("aria-valuetext", "30 %");
	await expect(gain(remote)).toHaveAttribute("aria-valuetext", "30 %");
});

test("the remote offers to sync the libraries when it connects; Sync on either device makes them the same", async ({
	page,
	browser,
}) => {
	test.setTimeout(90_000);
	const computer = page;
	await computer.goto("/?sim");
	await computer.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(computer.locator("#status")).toContainText("Connected");
	await computer.getByRole("button", { name: "Settings of preset 1A" }).click();
	await computer.getByRole("button", { name: "Copy to library" }).click();
	await expect(computer.locator("#library .pmain")).toHaveText(["Clean Sparkle"]);
	await computer.keyboard.press("Escape");

	await computer.locator("#pair").click();
	const qr = computer.locator(".pairwait .qr");
	await expect(qr).toHaveAttribute("data-link", /#pair=[0-9a-f]{32}$/);
	const context = await browser.newContext({ baseURL: "http://localhost:5173", storageState: WELCOMED });
	phones.push(context);
	const remote = await context.newPage();
	await remote.goto((await qr.getAttribute("data-link")) ?? "");

	const question = remote.getByRole("dialog", { name: "Sync the libraries?" });
	// It lists the presets that each device gets.
	const toRemote = question.getByRole("list", { name: "To this device, from the main device (1)" });
	await expect(toRemote).toContainText("Clean Sparkle", { timeout: 20_000 });
	await expect(question.getByRole("list")).toHaveCount(1);
	await expect(question.getByLabel("Don't ask again")).not.toBeChecked();
	await question.getByRole("button", { name: "Sync" }).click();
	await expect(remote.locator("#library .pmain")).toHaveText(["Clean Sparkle"]);
	await expect(computer.locator("#library .pmain")).toHaveText(["Clean Sparkle"]);

	await remote.getByRole("button", { name: "Sync with the main device" }).click();
	await expect(remote.locator(".toast")).toContainText("The two libraries have the same presets.");

	// the main device syncs too, from its own button; it does not have the "ask" setting of the remote
	await computer.getByRole("button", { name: "Settings of preset 1B" }).click();
	await computer.getByRole("button", { name: "Copy to library" }).click();
	await expect(computer.locator("#library .pmain")).toHaveText(["Clean Sparkle", "Edge of Breakup"]);
	await computer.keyboard.press("Escape");
	await computer.getByRole("button", { name: "Sync with the remote" }).click();
	const fromMain = computer.getByRole("dialog", { name: "Sync the libraries" });
	await expect(fromMain.getByRole("list", { name: "To the remote, from this device (1)" })).toContainText(
		"Edge of Breakup",
	);
	await expect(fromMain.getByRole("checkbox")).toHaveCount(0);
	await fromMain.getByRole("button", { name: "Sync" }).click();
	await expect(remote.locator("#library .pmain")).toHaveText(["Clean Sparkle", "Edge of Breakup"]);
	await expect(remote.locator(".toast")).toContainText("The main device added a preset to the library.");
	await expect(computer.locator(".toast")).toContainText(
		"Libraries synced: 0 presets came here, 1 preset went to the remote.",
	);
});

test("when the main device disconnects from the amp, the remote says so at once", async ({
	page,
	browser,
}) => {
	const computer = page;
	await computer.goto("/?sim");
	await computer.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(computer.locator("#status")).toContainText("Connected");
	await computer.locator("#pair").click();
	const qr = computer.locator(".pairwait .qr");
	await expect(qr).toHaveAttribute("data-link", /#pair=[0-9a-f]{32}$/);
	const context = await browser.newContext({ baseURL: "http://localhost:5173", storageState: WELCOMED });
	phones.push(context);
	const remote = await context.newPage();
	await remote.goto((await qr.getAttribute("data-link")) ?? "");
	await expect(computer.locator("#pair")).toContainText("Remote:", { timeout: 20_000 });
	await expect(remote.locator("#status")).toHaveText("Connected", { timeout: 20_000 });
	await remote.keyboard.press("Escape"); // a sync question, if any

	await computer.locator("#disconnect").click();
	const question = computer.getByRole("dialog", { name: "Disconnect from the amp?" });
	await question.getByRole("button", { name: "Disconnect", exact: true }).click();
	await expect(computer.locator("#status")).toHaveText("Not connected");
	await expect(remote.locator("#status")).toHaveText("The main device is not connected to the amp.", {
		timeout: 5_000,
	});
	await remote.screenshot({ path: "e2e/.results/remote-after-disconnect.png" });
});
