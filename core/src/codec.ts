// The editor protocol's wire format: SysEx frames whose data is packed into 7-bit bytes.

/**
 * Start of every editor-protocol message: SysEx start, the Line 6 maker id, the product family (0x25,
 * Catalyst) and member, and the editor command. The member is the model: see MODELS. HEADER has the
 * Catalyst 60's; `frame` puts in the member of the amp that it is for.
 */
export const HEADER = Uint8Array.of(0xf0, 0x00, 0x01, 0x0c, 0x25, 0x01, 0x4d);
const MEMBER_AT = 5;

/** The Catalyst product family, the high part of a device number (0x250001 = Catalyst 60). */
export const FAMILY = 0x25;

/**
 * The models of the family, by member. All three have the same MIDI table for firmware 2. The
 * Catalyst 60 and the Catalyst 100 are tested. The CX models answer as the model of the same size.
 */
export const MODELS: Readonly<Record<number, string>> = {
	1: "Catalyst 60",
	2: "Catalyst 100",
	3: "Catalyst 200",
};

/** The standard MIDI identity request. The amp ignores editor commands until it has seen one. */
export const IDENTITY_REQUEST = Uint8Array.of(0xf0, 0x7e, 0x7f, 0x06, 0x01, 0xf7);

const DATA_START = 12;

/**
 * 7-bit packing. A MIDI data byte may not use its top bit, so the data goes out in groups of
 * seven bytes, each group preceded by one byte that holds the seven top bits.
 */
export function pack(data: Uint8Array): Uint8Array {
	const groups = Math.ceil(data.length / 7);
	const out = new Uint8Array(groups * 8);
	for (let g = 0; g < groups; g++) {
		let top = 0;
		for (let k = 0; k < 7; k++) {
			const byte = data[g * 7 + k] ?? 0;
			if (byte & 0x80) top |= 0x40 >> k;
			out[g * 8 + 1 + k] = byte & 0x7f;
		}
		out[g * 8] = top;
	}
	return out;
}

/** The data inside one complete frame (from 0xF0 to 0xF7). */
export function unpack(message: Uint8Array): Uint8Array {
	const body = message.subarray(DATA_START, message.length - 1);
	const length = (((message[10] ?? 0) << 4) | (message[11] ?? 0)) + 1;
	const out = new Uint8Array(body.length);
	let n = 0;
	for (let s = 0; s < body.length; s += 8) {
		const top = body[s] ?? 0;
		for (let k = 0; k < 7 && s + 1 + k < body.length; k++) {
			const byte = body[s + 1 + k] ?? 0;
			out[n++] = top & (0x40 >> k) ? byte | 0x80 : byte;
		}
	}
	return out.slice(0, Math.min(length, n));
}

/**
 * One frame: header, channel, counter, index, length (two nibbles), packed data, SysEx end. `member` is
 * the model of the amp (MODELS); the default is the Catalyst 60.
 */
export function frame(channel: number, counter: number, data: Uint8Array, member = 1): Uint8Array {
	const last = data.length - 1;
	const packed = pack(data);
	const out = new Uint8Array(DATA_START + packed.length + 1);
	out.set(HEADER);
	out[MEMBER_AT] = member;
	out.set([channel, counter & 0x7f, 0, last >> 4, last & 15], HEADER.length);
	out.set(packed, DATA_START);
	out[out.length - 1] = 0xf7;
	return out;
}

/** True if the bytes are an editor-protocol frame of a known model (and not, say, an identity reply). */
export function isFrame(message: Uint8Array): boolean {
	return (
		message.length > DATA_START &&
		HEADER.every((byte, i) => (i === MEMBER_AT ? MODELS[message[i] ?? 0] !== undefined : message[i] === byte))
	);
}

/**
 * The model member in the amp's answer to the identity request: the standard MIDI identity reply
 * (F0 7E ch 06 02, maker 00 01 0C, family, member, version) or the amp's own one (F0 00 01 0C 25 member
 * 06 02 ...). Null for any other message, or another family or model.
 */
export function memberOf(message: Uint8Array): number | null {
	let member: number | undefined;
	if (message[1] === 0x7e && message[3] === 0x06 && message[4] === 0x02) {
		if (message[8] === FAMILY && message[9] === 0) member = message[10];
	} else if (
		message[1] === 0x00 &&
		message[2] === 0x01 &&
		message[3] === 0x0c &&
		message[4] === FAMILY &&
		message[6] === 0x06 &&
		message[7] === 0x02
	) {
		member = message[5];
	}
	return member !== undefined && MODELS[member] !== undefined ? member : null;
}
