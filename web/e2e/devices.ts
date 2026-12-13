import { type Browser, type BrowserContextOptions, devices } from "@playwright/test";

/**
 * A phone in the engine under test: an iPhone in WebKit, an Android phone elsewhere. Firefox cannot
 * pretend to be a phone (no `isMobile`), so there it is a phone-sized touch screen.
 */
export function phoneOf(browserName: string): BrowserContextOptions {
	const { defaultBrowserType: _, ...phone } =
		browserName === "webkit" ? devices["iPhone 13"] : devices["Pixel 7"];
	if (browserName !== "firefox") return phone;
	const { isMobile: __, ...firefox } = phone;
	return firefox;
}

// Pairing needs WebRTC between two separate browser contexts on this computer, as the computer's tab
// and the phone are. Some browser builds cannot do that here: on Windows, Playwright's WebKit has no
// WebRTC and its Firefox finds no address on a localhost page; on Linux, WebKit hides its address behind
// a .local name that another context cannot resolve. Real phones and computers on one Wi-Fi resolve those
// names. Where it cannot work, the tests are skipped, not failed.
export async function webrtcBetweenContexts(browser: Browser): Promise<boolean> {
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
