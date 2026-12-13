// The pairing server: the network group of an address, and the presences of discoverable devices.
// Node's own test runner, no packages. The routes run against handlePair in a small server here, so
// that the test does not need the built page.

import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { bucket, handlePair } from "./signal.ts";

let server: Server;
let base = "";

before(async () => {
	process.env.TRUST_PROXY = "1"; // so that a test can choose the address the server sees
	server = createServer((req, res) => {
		void handlePair(req, res).then(
			(handled) => {
				if (handled) return;
				res.statusCode = 404;
				res.end();
			},
			() => {
				res.statusCode = 500;
				res.end();
			},
		);
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
	server.close();
	delete process.env.TRUST_PROXY;
});

interface Reply {
	status: number;
	body: Record<string, unknown> | null;
}

/** One request. `forwarded` is the address a proxy would report, and so the network group of the call. */
async function call(method: string, path: string, body?: unknown, forwarded?: string): Promise<Reply> {
	const headers: Record<string, string> = {};
	if (body !== undefined) headers["Content-Type"] = "application/json";
	if (forwarded) headers["X-Forwarded-For"] = forwarded;
	const init: RequestInit = { method, headers };
	if (body !== undefined) init.body = JSON.stringify(body);
	const res = await fetch(base + path, init);
	const text = await res.text();
	return { status: res.status, body: text ? (JSON.parse(text) as Record<string, unknown>) : null };
}

async function room(forwarded?: string): Promise<{ id: string; key: string }> {
	const res = await call("POST", "/pair", {}, forwarded);
	assert.equal(res.status, 200);
	return { id: String(res.body?.id), key: String(res.body?.key) };
}

async function presence(label: string, forwarded?: string): Promise<{ id: string; key: string }> {
	const res = await call("POST", "/pair/near", { label }, forwarded);
	assert.equal(res.status, 200);
	return { id: String(res.body?.id), key: String(res.body?.key) };
}

async function listed(id: string, key: string, forwarded?: string): Promise<unknown[]> {
	const res = await call("GET", `/pair/${id}/near?key=${key}`, undefined, forwarded);
	assert.equal(res.status, 200);
	return (res.body?.devices as unknown[]) ?? [];
}

test("bucket groups the addresses that share a network", () => {
	// A private address or the loopback address: one group for the local network.
	for (const address of [
		"10.0.0.1",
		"10.255.255.254",
		"172.16.0.1",
		"172.31.255.255",
		"192.168.1.5",
		"127.0.0.1",
		"169.254.10.20",
		"::ffff:192.168.1.5",
		"::ffff:127.0.0.1",
		"::1",
		"fd12:3456:789a:1::5",
		"fe80::1",
	])
		assert.equal(bucket(address), "lan", address);

	// A public address is exact. Shared address space (CGNAT) is public.
	assert.equal(bucket("203.0.113.7"), "203.0.113.7");
	assert.equal(bucket("100.64.0.1"), "100.64.0.1");
	assert.equal(bucket("100.127.255.255"), "100.127.255.255");
	assert.equal(bucket("172.32.0.1"), "172.32.0.1");
	assert.equal(bucket("::ffff:203.0.113.7"), "203.0.113.7");

	// IPv6: the first four hextets, expanded and without leading zeros.
	assert.equal(bucket("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2");
	assert.equal(bucket("2001:0db8:0001:0002::"), "2001:db8:1:2");
	assert.equal(bucket("2001:db8::1"), "2001:db8:0:0");
	assert.equal(bucket("::"), "0:0:0:0");
});

test("a presence is registered with a clean label and listed in its group", async () => {
	const created = await call("POST", "/pair/near", { label: "  Phone \u0007 · K7Q2  " });
	assert.equal(created.status, 200);
	assert.match(String(created.body?.id), /^[0-9a-f]{32}$/);
	assert.match(String(created.body?.key), /^[0-9a-f]{32}$/);

	const main = await room();
	assert.deepEqual(await listed(main.id, main.key), [
		{ id: created.body?.id, label: "Phone  · K7Q2", state: "idle" },
	]);

	// The list is newest first, and a long label is cut at 40 characters.
	const long = await call("POST", "/pair/near", { label: "x".repeat(50) });
	assert.equal(long.status, 200);
	const devices = (await listed(main.id, main.key)) as { id: string; label: string }[];
	assert.equal(devices[0]?.id, long.body?.id);
	assert.equal(devices[0]?.label.length, 40);
});

test("a label with only spaces or control characters is refused", async () => {
	for (const label of ["", "   ", "\u0000\u0007", 42, null]) {
		const res = await call("POST", "/pair/near", { label });
		assert.equal(res.status, 400, String(label));
	}
});

test("an invite wakes the presence and a decline clears it", async () => {
	const main = await room();
	const near = await presence("Android phone · A2B3");

	// The device waits for an invite while the main device invites it.
	const waiting = call("GET", `/pair/near/${near.id}?key=${near.key}`);
	const invited = await call("POST", `/pair/${main.id}/invite`, {
		key: main.key,
		to: near.id,
		from: "Catalyst 60 · Mac",
	});
	assert.equal(invited.status, 204);
	const woke = await waiting;
	assert.equal(woke.status, 200);
	assert.deepEqual(woke.body, { invite: { room: main.id, from: "Catalyst 60 · Mac" } });

	const devices = (await listed(main.id, main.key)) as { id: string; state: string }[];
	assert.equal(devices.find((device) => device.id === near.id)?.state, "invited");

	const declined = await call("POST", `/pair/near/${near.id}/decline`, { key: near.key });
	assert.equal(declined.status, 204);
	const afterDecline = (await listed(main.id, main.key)) as { id: string; state: string }[];
	assert.equal(afterDecline.find((device) => device.id === near.id)?.state, "declined");

	// It stays findable: a new invite works after a decline.
	assert.equal(
		(
			await call("POST", `/pair/${main.id}/invite`, {
				key: main.key,
				to: near.id,
				from: "Catalyst 60 · Mac",
			})
		).status,
		204,
	);
	const again = await call("GET", `/pair/near/${near.id}?key=${near.key}`);
	assert.equal(again.status, 200);
	assert.equal((again.body?.invite as { room?: string } | null)?.room, main.id);
});

test("a poll that has the invite wakes when the invite is taken back", async () => {
	const main = await room();
	const near = await presence("Android tablet · M4N5");
	const invite = { key: main.key, to: near.id, from: "Catalyst 100 · Windows computer" };
	assert.equal((await call("POST", `/pair/${main.id}/invite`, invite)).status, 204);

	// The tab shows the question and waits with `have`: a decline ends the wait with no invite.
	const shown = call("GET", `/pair/near/${near.id}?key=${near.key}&have=${main.id}`);
	assert.equal((await call("POST", `/pair/near/${near.id}/decline`, { key: near.key })).status, 204);
	const afterDecline = await shown;
	assert.equal(afterDecline.status, 200);
	assert.deepEqual(afterDecline.body, { invite: null });

	// The same when the main device closes its room.
	assert.equal((await call("POST", `/pair/${main.id}/invite`, invite)).status, 204);
	const shownAgain = call("GET", `/pair/near/${near.id}?key=${near.key}&have=${main.id}`);
	assert.equal((await call("DELETE", `/pair/${main.id}?key=${main.key}`)).status, 204);
	const afterClose = await shownAgain;
	assert.equal(afterClose.status, 200);
	assert.deepEqual(afterClose.body, { invite: null });
	assert.equal((await call("DELETE", `/pair/near/${near.id}?key=${near.key}`)).status, 204);
});

test("only the main device that invited sees the decline", async () => {
	const address = "198.18.80.1";
	const asker = await room(address);
	const bystander = await room(address);
	const near = await presence("iPhone · P6Q7", address);
	const invite = { key: asker.key, to: near.id, from: "Catalyst 60 · Mac" };
	assert.equal((await call("POST", `/pair/${asker.id}/invite`, invite, address)).status, 204);
	const seen = (await listed(bystander.id, bystander.key, address)) as { id: string; state: string }[];
	assert.equal(seen.find((device) => device.id === near.id)?.state, "idle");
	assert.equal((await call("POST", `/pair/near/${near.id}/decline`, { key: near.key }, address)).status, 204);
	const mine = (await listed(asker.id, asker.key, address)) as { id: string; state: string }[];
	assert.equal(mine.find((device) => device.id === near.id)?.state, "declined");
	const theirs = (await listed(bystander.id, bystander.key, address)) as { id: string; state: string }[];
	assert.equal(theirs.find((device) => device.id === near.id)?.state, "idle");
});

test("a wrong key is refused on every main device call", async () => {
	const main = await room();
	const near = await presence("iPad · C3D4");
	const bad = "0".repeat(32);
	assert.equal((await call("GET", `/pair/${main.id}/near?key=${bad}`)).status, 403);
	assert.equal(
		(await call("POST", `/pair/${main.id}/invite`, { key: bad, to: near.id, from: "Amp · Mac" })).status,
		403,
	);
	assert.equal((await call("GET", `/pair/near/${near.id}?key=${bad}`)).status, 403);
	assert.equal((await call("POST", `/pair/near/${near.id}/decline`, { key: bad })).status, 403);
	assert.equal((await call("DELETE", `/pair/near/${near.id}?key=${bad}`)).status, 403);
});

test("an unknown presence or a presence in another group is not found", async () => {
	const main = await room("203.0.113.7");
	const other = await presence("Linux computer · E5F6", "198.51.100.9");

	// The main device does not list the device of another group, and cannot invite it.
	assert.deepEqual(await listed(main.id, main.key, "203.0.113.7"), []);
	assert.equal(
		(
			await call(
				"POST",
				`/pair/${main.id}/invite`,
				{
					key: main.key,
					to: other.id,
					from: "Catalyst 60 · Mac",
				},
				"203.0.113.7",
			)
		).status,
		404,
	);
	assert.equal(
		(
			await call(
				"POST",
				`/pair/${main.id}/invite`,
				{
					key: main.key,
					to: "0".repeat(32),
					from: "Catalyst 60 · Mac",
				},
				"203.0.113.7",
			)
		).status,
		404,
	);
	assert.equal((await call("GET", `/pair/near/${"0".repeat(32)}?key=${"0".repeat(32)}`)).status, 404);
});

test("a presence already invited by another room gives 409", async () => {
	const first = await room();
	const second = await room();
	const near = await presence("Mac · G7H8");
	assert.equal(
		(await call("POST", `/pair/${first.id}/invite`, { key: first.key, to: near.id, from: "Amp · Mac" }))
			.status,
		204,
	);
	assert.equal(
		(await call("POST", `/pair/${second.id}/invite`, { key: second.key, to: near.id, from: "Amp · Mac" }))
			.status,
		409,
	);
});

test("a room can invite ten devices, and then gets 429", async () => {
	const address = "198.18.0.1";
	const main = await room(address);
	const devices: { id: string; key: string }[] = [];
	for (let i = 0; i < 11; i++) devices.push(await presence(`Phone ${i} · AB${i}`, address));
	for (let i = 0; i < 10; i++) {
		const res = await call(
			"POST",
			`/pair/${main.id}/invite`,
			{ key: main.key, to: devices[i]?.id, from: "Amp · Mac" },
			address,
		);
		assert.equal(res.status, 204, `invite ${i + 1}`);
	}
	const refused = await call(
		"POST",
		`/pair/${main.id}/invite`,
		{ key: main.key, to: devices[10]?.id, from: "Amp · Mac" },
		address,
	);
	assert.equal(refused.status, 429);
});

test("a group holds at most 20 presences", async () => {
	const address = "198.18.40.1";
	for (let i = 0; i < 20; i++) {
		const res = await call("POST", "/pair/near", { label: `Phone ${i} · AB${i}` }, address);
		assert.equal(res.status, 200, `presence ${i + 1}`);
	}
	const refused = await call("POST", "/pair/near", { label: "One more · CD12" }, address);
	assert.equal(refused.status, 429);
});

test("a deleted presence is gone, and closing the room clears its invite", async () => {
	const main = await room();
	const near = await presence("iPhone · J9K1");
	const invited = await call("POST", `/pair/${main.id}/invite`, {
		key: main.key,
		to: near.id,
		from: "Catalyst 60 · Mac",
	});
	assert.equal(invited.status, 204);

	// Closing the room removes the invite, so the device is idle again and no room id points at it.
	assert.equal((await call("DELETE", `/pair/${main.id}?key=${main.key}`)).status, 204);
	const second = await room();
	const cleared = (await listed(second.id, second.key)) as { id: string; state: string }[];
	assert.equal(cleared.find((device) => device.id === near.id)?.state, "idle");

	// A new invite reaches the device again, and then the device deletes its presence.
	assert.equal(
		(
			await call("POST", `/pair/${second.id}/invite`, {
				key: second.key,
				to: near.id,
				from: "Catalyst 60 · Mac",
			})
		).status,
		204,
	);
	assert.equal((await call("DELETE", `/pair/near/${near.id}?key=${near.key}`)).status, 204);
	assert.equal((await call("DELETE", `/pair/near/${near.id}?key=${near.key}`)).status, 404);
	assert.equal((await call("GET", `/pair/near/${near.id}?key=${near.key}`)).status, 404);
	const gone = (await listed(second.id, second.key)) as { id: string }[];
	assert.equal(
		gone.some((device) => device.id === near.id),
		false,
	);
});
