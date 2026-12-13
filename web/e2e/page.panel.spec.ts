import { expect, test } from "@playwright/test";

test("the panel loads and waits for an amp", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto("/");
	await expect(page).toHaveTitle("Cata");
	await expect(page.locator("#status")).toHaveText("Not connected");
	await expect(page.locator("#read-t")).toHaveText("Connect");
	for (const name of [
		"Save to slot…",
		"Export to file",
		"Export all",
		"Import all…",
		"Add from file",
		"Export library",
	]) {
		await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test("nothing that needs the amp takes clicks before it is connected", async ({ page }) => {
	await page.goto("/");
	for (const part of ["#chain", "#cards", "#side .plist:not(.lib)", "#side .ampbtns"]) {
		await expect(page.locator(part)).toHaveAttribute("inert", "");
	}
	// the library and its files do not need the amp
	await expect(page.getByRole("button", { name: "Export library", exact: true })).toBeEnabled();
	await expect(page.locator("#read")).toBeEnabled();
});

test("a first visit shows the welcome; “Don't show this again” keeps it closed", async ({ browser }) => {
	const page = await (
		await browser.newContext({ baseURL: "http://localhost:5173", storageState: { cookies: [], origins: [] } })
	).newPage();
	await page.goto("/");
	const welcome = page.getByRole("dialog", { name: "Welcome to Cata" });
	await expect(welcome).toContainText("did not make this app");
	await expect(welcome).toContainText("Tested on the Catalyst 60 and the Catalyst 100 with firmware 2.02");
	// A release (0.1.1), a build after it (0.1.1-3-gf10fb01, maybe -dirty), or a commit only (a clone without tags).
	await expect(welcome).toContainText(/Version (\d+\.\d+\.\d+[\w.-]*|[0-9a-f]{7,}(-dirty)?)\. /);
	await expect(welcome.getByRole("link", { name: "Cata on GitHub" })).toHaveAttribute(
		"href",
		"https://github.com/tranhd95/cata",
	);
	await page.getByRole("button", { name: "Got it" }).click();
	await expect(welcome).toHaveCount(0);
	// then the two ways in
	await expect(page.getByRole("dialog", { name: "How do you want to start?" })).toBeVisible();
	await page.reload();
	await expect(welcome).toBeVisible(); // not ticked: it comes back
	await page.getByLabel("Don't show this again").check();
	await page.getByRole("button", { name: "Got it" }).click();
	await page.reload();
	await expect(page.locator("#status")).toHaveText("Not connected");
	await expect(welcome).toHaveCount(0);
	// the footer opens it again
	await page
		.getByRole("dialog", { name: "How do you want to start?" })
		.getByRole("button", { name: "Close", exact: true })
		.click();
	await page.getByRole("button", { name: "About and tips" }).click();
	await expect(welcome).toBeVisible();
	await page.context().close();
});

test("the footer and the start screen link to the source code on GitHub", async ({ page }) => {
	await page.goto("/");
	const url = "https://github.com/tranhd95/cata";
	const foot = page.locator("footer.foot").getByRole("link", { name: /GitHub/ });
	await expect(foot).toBeVisible();
	await expect(foot).toHaveAttribute("href", url);
	const start = page.getByRole("dialog", { name: "How do you want to start?" });
	const startLink = start.getByRole("link", { name: /GitHub/ });
	await expect(startLink).toBeVisible();
	await expect(startLink).toHaveAttribute("href", url);
});

test("without an amp, the start sheet offers both ways in; Connect opens it again", async ({ page }) => {
	await page.goto("/");
	const start = page.getByRole("dialog", { name: "How do you want to start?" });
	await expect(start.getByRole("region", { name: "Connect the amp" })).toBeVisible();
	await expect(start.getByRole("region", { name: "Use as a remote" })).toBeVisible();
	await expect(start.getByLabel("Code from the main device")).toBeVisible();
	await start.getByRole("button", { name: "Close", exact: true }).click();
	await expect(start).toHaveCount(0);
	await page.locator("#read").click();
	await expect(start).toBeVisible();
});
