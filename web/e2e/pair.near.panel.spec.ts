import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import { WELCOMED } from "../playwright.config.ts";
import { phoneOf, webrtcBetweenContexts } from "./devices.ts";

// Pairing a device nearby: the main device lists the devices that show the start sheet on its network,
// invites one, and that device accepts. The server groups the devices by the address that it sees. The
// dev server runs with TRUST_PROXY=1 (playwright.config.ts), so each test gives its devices their own
// address in X-Forwarded-For, as a proxy does. Then the tests do not see the devices of other tests.

const contexts: BrowserContext[] = [];
test.afterEach(async () => {
	for (const context of contexts.splice(0)) await context.close();
});

let last = 0;
/** A public address (TEST-NET-3) for the network of one test. */
const network = () => `203.0.113.${++last}`;

async function open(browser: Browser, address: string, url: string, phone = false): Promise<Page> {
	const context = await browser.newContext({
		...(phone ? phoneOf(browser.browserType().name()) : {}),
		baseURL: "http://localhost:5173",
		storageState: WELCOMED,
		extraHTTPHeaders: { "x-forwarded-for": address },
	});
	contexts.push(context);
	const page = await context.newPage();
	await page.goto(url);
	return page;
}

/** The main device: the simulated amp, connected, with "Remote control" open. */
async function mainDevice(browser: Browser, address: string): Promise<Page> {
	const main = await open(browser, address, "/?sim");
	await main.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(main.locator("#status")).toContainText("Connected");
	await main.locator("#pair").click();
	await expect(main.getByRole("dialog", { name: "Remote control" })).toBeVisible();
	return main;
}

/** A device that shows the start sheet, and the name that the main device finds it by. */
async function findable(browser: Browser, address: string): Promise<{ page: Page; label: string }> {
	const page = await open(browser, address, "/", true);
	const own = page.locator(".nearself b");
	await expect(own).toHaveText(/ · [A-HJ-NP-Z2-9]{4}$/);
	return { page, label: (await own.textContent()) ?? "" };
}

const nearRow = (main: Page, label: string) =>
	main.getByRole("dialog", { name: "Remote control" }).locator(".nearlist li", { hasText: label });

const question = (page: Page) => page.getByRole("alertdialog", { name: /^Pair with Catalyst 60 · / });

let reachable: Promise<boolean> | null = null;
test.beforeEach(async ({ browser, page }, testInfo) => {
	await page.goto("/");
	const has = await page.evaluate(() => typeof RTCPeerConnection !== "undefined");
	test.skip(!has, "This browser build has no WebRTC, so nothing is findable.");
	// Only Accept connects the two devices.
	if (!testInfo.title.includes("accepts")) return;
	reachable ??= webrtcBetweenContexts(browser);
	test.skip(!(await reachable), "Two browser contexts here cannot reach each other over WebRTC.");
});

test("a device nearby accepts the invite of the main device and is its remote", async ({ browser }) => {
	const address = network();
	const main = await mainDevice(browser, address);
	const { page: handset, label } = await findable(browser, address);

	const row = nearRow(main, label);
	await expect(row).toBeVisible({ timeout: 10_000 });
	await row.getByRole("button", { name: `Pair ${label}` }).click();
	await expect(row).toContainText("Waiting for an answer");

	await expect(question(handset)).toContainText("wants to use this device as its remote");
	await question(handset).getByRole("button", { name: "Accept" }).click();

	// The usual pairing link does the rest: no question on the main device.
	await expect(main.locator("#pair")).toContainText("Remote:", { timeout: 20_000 });
	await expect(handset.locator("#status")).toHaveText("Connected", { timeout: 20_000 });
});

test("a device nearby that declines is not paired, and the main device can ask again", async ({
	browser,
}) => {
	const address = network();
	const main = await mainDevice(browser, address);
	const { page: handset, label } = await findable(browser, address);

	const row = nearRow(main, label);
	await row.getByRole("button", { name: `Pair ${label}` }).click({ timeout: 10_000 });
	await question(handset).getByRole("button", { name: "Decline" }).click();

	await expect(question(handset)).toHaveCount(0);
	await expect(handset.getByRole("dialog", { name: "How do you want to start?" })).toBeVisible();
	expect(new URL(handset.url()).hash).toBe("");
	await expect(row).toContainText("Declined.", { timeout: 10_000 });

	// It is still findable: a second invite shows the question again, and Escape declines it.
	await row.getByRole("button", { name: `Pair ${label}` }).click();
	await expect(question(handset)).toBeVisible();
	await handset.keyboard.press("Escape");
	await expect(question(handset)).toHaveCount(0);
	await expect(handset.getByRole("dialog", { name: "How do you want to start?" })).toBeVisible();
});

test("when the main device cancels, the question on the device nearby goes away", async ({ browser }) => {
	const address = network();
	const main = await mainDevice(browser, address);
	const { page: handset, label } = await findable(browser, address);

	await nearRow(main, label)
		.getByRole("button", { name: `Pair ${label}` })
		.click({ timeout: 10_000 });
	await expect(question(handset)).toBeVisible();
	await main.getByRole("dialog", { name: "Remote control" }).getByRole("button", { name: "Cancel" }).click();
	await expect(question(handset)).toHaveCount(0, { timeout: 10_000 });
});

test("a main device on another network does not find the device", async ({ browser }) => {
	const main = await mainDevice(browser, network());
	const { label } = await findable(browser, network());

	const list = main.getByRole("dialog", { name: "Remote control" }).locator(".nearlist");
	await expect(list).toContainText("No devices found");
	await main.waitForTimeout(4500); // two refreshes of the list
	await expect(nearRow(main, label)).toHaveCount(0);
});
