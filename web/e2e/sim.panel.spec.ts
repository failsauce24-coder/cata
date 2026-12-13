// The page connected to the simulated amp (src/simAmp.ts, opened with ?sim).
// Covers what needs a connected amp without one plugged in: edits, drafts, saving, discarding, a knob
// turned on the amp, and the cable pulled.

import { writeFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import golden from "../../core/test/golden.json" with { type: "json" };

interface Sim {
	values: Map<number, number>;
	panel: Map<number, number>;
	slots: Map<number, number>[];
	names: string[];
	member: number;
	turn(name: string, value: number): void;
	unplug(): void;
	plug(): void;
}
declare const simAmp: Sim;

const GAIN = 5; // editor ids
const FX2_MODEL = 25;
const PLATE = 20;

/** A stored value on the simulated amp: now, or in a preset slot (0 = 1A). */
const onAmp = (page: Page, id: number, slot?: number) =>
	page.evaluate(
		([id, slot]) => (slot === -1 ? simAmp.values : simAmp.slots[slot])?.get(id),
		[id, slot ?? -1],
	);

async function connect(page: Page): Promise<void> {
	await page.goto("/?sim");
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(page.locator(".knob[data-key=gain]")).toHaveAttribute("aria-valuetext", "25 %");
}

/** Make the simulated amp answer as another model before the page asks what it is. */
async function startAs(page: Page, member: number): Promise<void> {
	await page.addInitScript((member) => {
		Object.defineProperty(window, "simAmp", {
			configurable: true,
			set(value: { member: number }) {
				value.member = member;
				Object.defineProperty(window, "simAmp", {
					configurable: true,
					value,
					writable: true,
				});
			},
		});
	}, member);
}

async function raiseGain(page: Page, steps: number): Promise<void> {
	await page.locator(".knob[data-key=gain]").focus();
	for (let i = 0; i < steps; i++) await page.keyboard.press("ArrowUp");
}

test("the simulated amp is found, tested, and connects", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto("/?sim");
	const sheet = page.getByRole("dialog", { name: "How do you want to start?" });
	await expect(sheet).toContainText("Catalyst 60 (simulated)");
	await expect(sheet).toContainText("2.02");
	await connect(page);
	await expect(page.locator("#side")).toContainText("Clean Sparkle");
	await expect(page.locator("#side")).toContainText("Leslie Organ");
	expect(errors).toEqual([]);
});

test("a Catalyst 100 connects as tested, with no warning, and takes changes", async ({ page }) => {
	// 2 answers as a Catalyst 100, and ignores messages for a Catalyst 60.
	await startAs(page, 2);
	await page.goto("/?sim");
	await expect(page.getByRole("dialog", { name: "How do you want to start?" })).toContainText("Tested");
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(page.locator(".knob[data-key=gain]")).toHaveAttribute("aria-valuetext", "25 %");
	await expect(page.locator("#untested")).toHaveCount(0);
	await raiseGain(page, 5);
	await expect.poll(async () => Math.round((((await onAmp(page, GAIN)) ?? 0) * 100) / 255)).toBe(30);
});

test("a Catalyst 200 connects as not tested, with the warning", async ({ page }) => {
	// 3 answers as a Catalyst 200.
	await startAs(page, 3);
	await page.goto("/?sim");
	const sheet = page.getByRole("dialog", { name: "How do you want to start?" });
	await expect(sheet).toContainText("Not tested");
	await expect(sheet).toContainText("2.02");
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(page.locator("#untested")).toContainText("This is a Catalyst 200.");
	await expect(page.locator("#untested")).toContainText("Some values can be wrong.");
});

test("a knob change reaches the amp and marks the preset as not saved", async ({ page }) => {
	await connect(page);
	await raiseGain(page, 5);
	const gain = page.locator(".knob[data-key=gain]");
	await expect(gain).toHaveAttribute("aria-valuetext", "30 %");
	await expect.poll(async () => Math.round((((await onAmp(page, GAIN)) ?? 0) * 100) / 255)).toBe(30);
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
	await expect(gain.locator(".was")).toHaveText("was 25 %");
});

test("a new effect model counts as a change and is saved with the preset", async ({ page }) => {
	await connect(page);
	await page.getByRole("button", { name: "Plate", exact: true }).click();
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
	await page.locator("#save-all").click();
	await page.locator("#modal button.apply").click();
	await expect(page.locator(".pmain.edited")).toHaveCount(0);
	expect(await onAmp(page, FX2_MODEL, 0)).toBe(PLATE);
});

test("discarding puts the amp back to the saved sound", async ({ page }) => {
	await connect(page);
	await raiseGain(page, 5);
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
	await page.locator(".pundo").click();
	await page.locator("#modal button.apply").click();
	await expect(page.locator(".knob[data-key=gain]")).toHaveAttribute("aria-valuetext", "25 %");
	await expect.poll(async () => Math.round((((await onAmp(page, GAIN)) ?? 0) * 100) / 255)).toBe(25);
	await expect(page.locator(".pmain.edited")).toHaveCount(0);
});

test("a knob turned on the amp shows on the page", async ({ page }) => {
	await connect(page);
	await page.evaluate(() => simAmp.turn("treble", 20));
	await expect(page.locator(".knob[data-key=treble]")).toHaveAttribute("aria-valuetext", "20 %");
});

test("pulling the cable says so on screen, and Reconnect brings the amp back", async ({ page }) => {
	await connect(page);
	await page.evaluate(() => simAmp.unplug());
	await expect(page.locator("#status")).toHaveText("The amp was disconnected.");
	await expect(page.locator("#read-t")).toHaveText("Reconnect");
	const banner = page.getByRole("alert").filter({ hasText: "The amp was disconnected." });
	await expect(banner).toBeVisible();
	await expect(banner).toContainText("Check the USB cable");
	await page.evaluate(() => simAmp.plug());
	await banner.getByRole("button", { name: "Reconnect" }).click();
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(banner).toBeHidden();
});

test("an import that loses the amp says so and names the slots it wrote", async ({ page }, info) => {
	const file = info.outputPath("set.catl6a");
	await writeFile(file, golden.set.text);
	await connect(page);
	const show = page.getByRole("button", { name: "Show presets" });
	if (await show.isVisible()) await show.click();
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "Import all…", exact: true }).click();
	await (await chooser).setFiles(file);
	await page.getByRole("dialog").getByRole("button", { name: "Replace all 12", exact: true }).click();
	// once 1A is written, pull the cable
	await page.waitForFunction((name) => simAmp.names[0]?.endsWith(name), golden.set.names[0]?.slice(2) ?? "");
	await page.evaluate(() => simAmp.unplug());
	const toast = page.locator("#toast");
	await expect(toast).toContainText("The import stopped", { timeout: 15_000 });
	await expect(toast).toContainText("Slots written: 1A.");
	await expect(toast).not.toContainText("All 12 presets written");
});

test("in Manual a change made here replaces the amp's knob, and a note says so", async ({ page }) => {
	await connect(page);
	await page.locator("#side .pmain", { hasText: "Manual" }).click();
	await expect(page.locator("#readout")).toHaveAttribute("aria-label", /Manual/);
	await page.evaluate(() => simAmp.turn("gain", 70));
	const note = page.locator("#manual-note");
	await expect(note).toContainText("replaces that knob");
	const gain = page.locator(".knob[data-key=gain]");
	await expect(gain).toHaveAttribute("aria-valuetext", "70 %");
	await raiseGain(page, 2);
	await expect(gain).toHaveAttribute("aria-valuetext", "72 %");
	await expect.poll(async () => Math.round((((await onAmp(page, GAIN)) ?? 0) * 100) / 255)).toBe(72);
	// the knob on the amp still points where it did
	expect(await page.evaluate((id) => simAmp.panel.get(id), GAIN)).toBe(Math.round((70 * 255) / 100));
	await note.getByRole("button", { name: "Close this note" }).click();
	await expect(note).toBeHidden();
	await page.reload();
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await page.locator("#side .pmain", { hasText: "Manual" }).click();
	await expect(page.locator("#readout")).toHaveAttribute("aria-label", /Manual/);
	await expect(note).toBeHidden();
});

test("a preset changed elsewhere under the same name is not shown as unsaved", async ({ page }) => {
	await connect(page);
	// let the page remember 1A as it is now
	await page.waitForTimeout(800);
	// Catalyst Edit stores 1A again with more gain, keeping its name
	await page.evaluate((id) => {
		const slots = simAmp.slots.map((slot) => [...slot]);
		const first = slots[0] ?? [];
		for (const pair of first) if (pair[0] === id) pair[1] = 153;
		localStorage.setItem("cata.sim.presets", JSON.stringify({ slots, names: simAmp.names }));
	}, GAIN);
	await page.reload();
	await page.getByRole("button", { name: "Connect to Catalyst 60 (simulated)" }).click();
	await expect(page.locator("#status")).toHaveText("Connected");
	await expect(page.locator(".knob[data-key=gain]")).toHaveAttribute("aria-valuetext", "60 %");
	await page.waitForTimeout(800);
	await expect(page.locator(".pmain.edited")).toHaveCount(0);
	await expect(page.locator("#readout")).toHaveAttribute("aria-label", /Saved/);
});

test("Save all shows what changes in each preset", async ({ page }) => {
	await connect(page);
	await raiseGain(page, 5);
	await expect(page.locator(".pmain.edited")).toHaveCount(1);
	await page.locator("#side .pmain", { hasText: /^1B/ }).click();
	await expect(page.locator("#readout")).toHaveAttribute("aria-label", /Bank 1, channel B/);
	// The readout shows 1B at once; the controls are locked until the amp has loaded it.
	await expect(page.locator("#readout")).not.toHaveAttribute("aria-busy", "true");
	await page.locator(".knob[data-key=treble]").focus();
	await page.keyboard.press("ArrowDown");
	await expect(page.locator(".pmain.edited")).toHaveCount(2);
	await page.locator("#save-all").click();
	const first = page.getByRole("list", { name: /^Changes to 1A/ });
	await expect(first).toContainText("Gain");
	await expect(first).toContainText("25 %");
	await expect(first).toContainText("30 %");
	await expect(page.getByRole("list", { name: /^Changes to 1B/ })).toContainText("Treble");
});

test("the signal chain shows a card below the bars, and marks it once it is there", async ({ page }) => {
	await connect(page);
	const card = page.locator("#card-fx2");
	await page.locator(".cnode", { hasText: "Effect 2" }).first().click();
	await expect(card).toHaveClass(/\bflash\b/);
	const bars = await page.locator(".deck-bar").boundingBox();
	const box = await card.boundingBox();
	expect(bars?.y ?? -1).toBeGreaterThanOrEqual(0); // the chain bar sticks: it stays in view
	expect(box?.y ?? 0).toBeGreaterThanOrEqual((bars?.y ?? 0) + (bars?.height ?? 0));
	await expect(card.getByRole("heading", { name: "Effect 2" })).toBeInViewport();
});

test("the signal chain does not move the page to a section that is in view", async ({ page }) => {
	await connect(page);
	const boost = page.locator("#card-amp .boost-sec");
	await expect(boost).toBeInViewport();
	await page.locator(".cnode", { hasText: "Boost" }).first().click();
	await expect(boost).toHaveClass(/\bflash\b/);
	await expect(page.locator("#card-amp")).not.toHaveClass(/\bflash\b/);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("while a preset loads, the readout and the row show it, and the controls are locked", async ({
	page,
}) => {
	await connect(page);
	// Slow the simulated amp, as a real amp is.
	await page.evaluate(() => {
		const plain = window.setTimeout;
		window.setTimeout = ((run: TimerHandler, delay?: number, ...rest: unknown[]) =>
			plain(run, delay === 4 ? 60 : delay, ...rest)) as typeof window.setTimeout;
	});
	await page.locator("#side .pmain", { hasText: /^3A/ }).click();
	const readout = page.locator("#readout");
	await expect(readout).toHaveAttribute("aria-busy", "true");
	await expect(readout).toHaveAttribute("aria-label", /Bank 3, channel A\. .*Busy: Loading preset 3A…/);
	await expect(page.locator(".pmain.loading")).toContainText("3A");
	await expect(page.locator("#cards")).toHaveAttribute("aria-busy", "true");
	// A key on a knob during the load changes nothing.
	const treble = page.locator(".knob[data-key=treble]");
	const before = await treble.getAttribute("aria-valuenow");
	await treble.focus();
	await page.keyboard.press("ArrowDown");
	expect(await treble.getAttribute("aria-valuenow")).toBe(before);

	await expect(readout).not.toHaveAttribute("aria-busy", "true", { timeout: 15_000 });
	await expect(page.locator(".pmain.loading")).toHaveCount(0);
	await expect(page.locator(".pmain.cur")).toContainText("3A");
	await expect(page.locator(".pmain.edited")).toHaveCount(0);
});
