// The story of the home as a function of the scroll. Pure: everything depends on `u`, the scroll in screens, so it plays the
// same down and up. The brackets have no movement of their own: at every `u` they stand at the smallest opening that lets
// the content through. The left one is the origin; the right one slides along the mark's diagonal and, when the screen has
// no more width, straight down. src/scripts/story.ts measures the page and paints what this returns.
import type { Placement, Point } from './geometry';

// Screens of scroll from the top of the page to the sign-up section, and where the brackets are already out of the screen.
export const LENGTH = 3.92;
export const GONE = 2.9;
// Settled moments: the idea, the answers, the date, the seats.
export const HOLDS = [0.86, 1.44, 1.88, 2.48];
// When the short line of each beat comes in and goes out. Never two at once.
export const BEATS = [
	[0.38, 0.46, 0.86, 0.9],
	[0.9, 0.98, 1.44, 1.48],
	[1.48, 1.56, 1.88, 1.92],
	[1.92, 2, 2.48, 2.53],
	[2.68, 2.75, 2.92, 2.98],
];

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const arrive = (t: number) => 1 - (1 - t) ** 2.4;

// Sizes in design units, multiplied by `q`. rows: seats per row. dayScale and nameScale: the date and the activity once
// they are over the seats.
interface Sheet {
	k: number;
	pad: number;
	x: number;
	y: number;
	line: number;
	avatar: [number, number, number];
	replies: number;
	replyStep: number;
	initials: number;
	head: number;
	seat: number;
	gap: number;
}
interface Design extends Sheet {
	rows: number[];
	dayScale: number;
	nameScale: number;
	height: number;
	width: number;
}

const WIDE: Design = {
	k: 1.5,
	pad: 12,
	x: 108,
	y: 14,
	line: 62,
	avatar: [30, 104, 44],
	replies: 216,
	replyStep: 60,
	initials: 56,
	head: 188,
	rows: [6, 9, 10],
	seat: 87,
	gap: 8,
	dayScale: 0.46,
	nameScale: 1,
	height: 728,
	width: 1130,
};
const NARROW: Design = {
	k: 0.72,
	pad: 8,
	x: 53,
	y: 3,
	line: 32,
	avatar: [10, 46, 32],
	replies: 107,
	replyStep: 50,
	initials: 40,
	head: 86,
	rows: [5, 5, 5, 5, 5],
	seat: 53,
	gap: 6,
	dayScale: 0.29,
	nameScale: 0.8,
	height: 512,
	width: 380,
};

export interface StoryLayout {
	width: number;
	height: number;
	// Where the content can start: under the header and the short line.
	top: number;
	narrow: boolean;
	// px per design unit.
	q: number;
	design: Design;
	sheet: Sheet;
}

export function storyLayout(width: number, height: number, header: number): StoryLayout {
	const narrow = width <= 760 || width / height < 0.95;
	const design = narrow ? NARROW : WIDE;
	const top = header + (narrow ? 12 : 28);
	const q = Math.min((height - top - (narrow ? 10 : 18)) / design.height, width / design.width);
	const d = design;
	const sheet: Sheet = {
		k: d.k * q,
		pad: d.pad * q,
		x: d.x * q,
		y: d.y * q,
		line: d.line * q,
		avatar: [d.avatar[0] * q, d.avatar[1] * q, d.avatar[2] * q],
		replies: d.replies * q,
		replyStep: d.replyStep * q,
		initials: d.initials * q,
		head: d.head * q,
		seat: d.seat * q,
		gap: d.gap * q,
	};
	return { width, height, top, narrow, q, design, sheet };
}

type Size = [width: number, height: number];

// What only the page knows: the size of the words, and where the face of the photo is.
export interface StoryMeasures {
	// Per line of the idea: where it starts, where each letter ends and how wide it is.
	letters: { x: number; stops: number[]; width: number }[];
	replies: Size[];
	date: Size;
	activity: Size;
	face: Point;
}

// Right and bottom edge of something the brackets hold, from the inner corner of the left one, and how much it arrived.
type Box = [right: number, bottom: number, arrived: number];

export interface Opening {
	// How far the right bracket went along the diagonal, and then straight down.
	d: number;
	dy: number;
}

interface Seat extends Point {
	size: number;
	// 0 to 1: it is there.
	shown: number;
	// 1 round, 0 square.
	round: number;
}

export interface StoryFrame {
	// Width seen of each line of the idea.
	idea: number[];
	replies: (Point & { shown: number })[];
	aso: number;
	date: Point & { scale: number; shown: boolean };
	activity: Point & { scale: number; shown: number };
	seats: Seat[];
	boxes: Box[];
	opening: Opening;
	// Screen place of the inner corner of the left bracket.
	origin: Point;
	left: Placement;
	right: Placement;
	chevron: Placement & { shown: number };
	cursor: Placement & { shown: number };
	// The photo: how open it is, its window on the screen and how far its image is moved so it opens on a face.
	photo: { open: number; window: [number, number, number, number]; shift: Point };
	// How far down (or up) each short line is, in % of its height.
	beats: number[];
	example: number;
	caption: number;
}

type Content = Omit<
	StoryFrame,
	'opening' | 'origin' | 'left' | 'right' | 'chevron' | 'cursor' | 'photo' | 'beats' | 'example' | 'caption'
> & {
	cursorAt: Point;
	cursorShown: number;
	typed: number;
	chevronShown: number;
	last: Seat;
};

export class Story {
	private readonly places: Size[] = [];
	private readonly order: number[];
	private readonly floors: Opening[] = [];
	private readonly limit: number;
	private readonly letters: number;

	constructor(
		readonly layout: StoryLayout,
		private readonly measures: StoryMeasures,
	) {
		const { sheet, design, narrow, width } = layout;
		this.limit = narrow ? width - 16 - 193.5 * sheet.k : 1e6;
		this.letters = measures.letters.reduce((sum, { stops }) => sum + stops.length - 1, 0);
		// Each row fills from the right, because people come in from the left; the empty seat waits in the last corner.
		const step = sheet.seat + sheet.gap;
		const all: Size[] = [];
		design.rows.forEach((count, row) => {
			for (let i = count - 1; i >= 0; i -= 1) all.push([sheet.pad + i * step, sheet.head + sheet.pad + row * step]);
		});
		const free = all.length - design.rows[design.rows.length - 1];
		this.places = [...all.slice(0, 3).reverse(), ...all.slice(3, free), ...all.slice(free + 1), all[free]];
		this.order = this.places.map((_, i) => {
			if (i < 3) return -1;
			if (i < free) return i - 3;
			return i === this.places.length - 1 ? free - 3 : i - 2;
		});
		for (const hold of HOLDS) this.floors.push(this.openFor(this.content(hold).boxes, this.floor(hold - 0.001)));
	}

	// What was opened for a settled moment stays open.
	private floor(u: number): Opening {
		return HOLDS.reduce<Opening>(
			(open, hold, i) =>
				u >= hold && this.floors[i]
					? { d: Math.max(open.d, this.floors[i].d), dy: Math.max(open.dy, this.floors[i].dy) }
					: open,
			{ d: 0, dy: 0 },
		);
	}

	// The least opening that clears every box. On its way in, a box pushes the end of the arm with its front edge; once it
	// arrives, the bracket holds it.
	private openFor(boxes: readonly Box[], { d, dy }: Opening): Opening {
		const { k } = this.layout.sheet;
		const tip = 34.8 * k;
		for (const [right, bottom, arrived] of boxes) {
			const corner = bottom + 0.5125 * right - 110 * k;
			const inside = Math.max(right - 105.2 * k, corner / 1.0125, 0);
			const pushed = Math.min(inside, Math.max(0, right - tip));
			d = Math.max(d, Math.min(mix(pushed, inside, smooth(between(arrived, 0.75, 1))), this.limit));
			if (inside > this.limit)
				dy = Math.max(
					dy,
					(corner - 1.0125 * this.limit) * smooth(between(right, tip + this.limit - 56, tip + this.limit)),
				);
		}
		return { d, dy };
	}

	private content(u: number): Content {
		const { sheet: c, narrow, width, design } = this.layout;
		const { k } = c;
		const { letters, replies: replySizes, date: dateSize, activity: activitySize } = this.measures;
		const boxes: Box[] = [];
		const hold = (x: number, y: number, arrived = 1) => boxes.push([x + c.pad, y + c.pad, arrived]);
		const kept = 1 - smooth(between(u, 1.46, 1.52));
		const outside = -(width * 0.62);

		// 1. The prompt writes the idea.
		let written = between(u, 0.46, 0.72) * this.letters;
		let cursorAt: Point = { x: 0, y: 0 };
		const idea = letters.map(({ x, stops, width: whole }, i) => {
			const last = stops.length - 1;
			const at = clamp(written, 0, last);
			const letter = Math.floor(at);
			const end = mix(stops[letter], stops[Math.min(letter + 1, last)], at - letter);
			if (written > 0 || i === 0)
				cursorAt = { x: c.x + x + end + 5 * k, y: c.y + c.line * i + c.line * 0.8 - 11.3 * k };
			if (written > 0 && kept === 1)
				hold(c.x + x + end + (written <= last || i === letters.length - 1 ? 38 * k : 0), c.y + c.line * (i + 1));
			written -= last;
			return (at === last ? whole + 2 : stops[letter]) * kept;
		});

		// 2. Each answer comes in from the left and its front edge pushes the bracket.
		const [avatarX, avatarY, avatarSize] = c.avatar;
		const replies = replySizes.map(([w, h], i) => {
			const t = arrive(between(u, 0.94 + i * 0.13, 1.07 + i * 0.13));
			const x = mix(outside - w, c.pad, t);
			const y = c.replies + i * c.replyStep;
			if (kept === 1) hold(x + w, y + h, t);
			return { x, y, shown: kept };
		});

		// 3. The people pack together, and the date grows until it opens the brackets.
		const grown = arrive(between(u, 1.6, 1.78));
		const [dw, dh] = dateSize;
		const [aw, ah] = activitySize;
		const head = smooth(between(u, 1.88, 1.95));
		const up = smooth(between(u, 1.91, 1.98));
		const scale = mix(0.1, 1, grown);
		const dateScale = scale * mix(1, design.dayScale, head);
		const date = { x: c.pad, y: c.pad + dh * (1 - scale), scale: dateScale, shown: u > 1.6 };
		const underDate = c.pad + dh + (narrow ? 4 : (8 * k) / 1.5 + (c.initials - ah) / 2);
		const headAt = narrow
			? { x: c.pad * 2 + dw * design.dayScale, y: c.pad + (dh * design.dayScale - ah * design.nameScale) / 2 }
			: { x: c.pad, y: c.pad + dh * design.dayScale + 6 };
		const activity = {
			x: mix(c.pad, headAt.x, Math.min(1, up * 1.6)),
			y: mix(underDate, headAt.y, up),
			scale: mix(1, design.nameScale, up),
			shown: grown,
		};
		if (grown > 0) {
			hold(c.pad + dw * dateScale, date.y + dh * dateScale);
			hold(activity.x + aw * grown * activity.scale, activity.y + ah * activity.scale);
		}

		// 4. The same people take the first seats and the rest arrive one by one.
		const seats = this.places.map(([seatX, seatY], i): Seat & { arrived: number } => {
			if (i >= 3) {
				const start = 2.04 + this.order[i] * 0.0125;
				const arrived = arrive(between(u, start, start + 0.09));
				const x = mix(outside - c.seat, seatX, arrived);
				if (x > outside / 2) hold(x + c.seat - c.pad * 0.4, seatY + c.seat - c.pad * 0.4, arrived);
				return { x, y: seatY, size: c.seat, shown: 1, round: 0, arrived };
			}
			const together = smooth(between(u, 1.5 + (2 - i) * 0.02, 1.58 + (2 - i) * 0.02));
			const seated = smooth(between(u, 1.96, 2.06));
			const from = i === 0 ? { x: avatarX, y: avatarY } : replies[i - 1];
			const row = narrow
				? {
						x: c.pad + dw - 3 * c.initials - 2 * c.gap + i * (c.initials + c.gap),
						y: underDate + ah + 6,
					}
				: { x: c.pad + aw + (24 * k) / 1.5 + i * (c.initials + c.gap), y: c.pad + dh + (8 * k) / 1.5 };
			const x = mix(mix(from.x, row.x, together), seatX, seated);
			const y = mix(mix(from.y, row.y, together), seatY, seated);
			const size = mix(mix(avatarSize, c.initials, together), c.seat, seated);
			const shown = i === 0 ? smooth(between(u, 0.68, 0.73)) : 1;
			if (shown && x > outside / 2) hold(x + size, y + size);
			return { x, y, size, shown, round: 1 - seated, arrived: 1 };
		});
		const last = seats[seats.length - 1];
		const inSeat = u > 1.9;
		if (inSeat) cursorAt = { x: last.x + (last.size - 32.4 * k) / 2, y: last.y + last.size * 0.62 };

		return {
			idea,
			replies,
			aso: 1 - smooth(between(u, 1.5, 1.57)),
			date,
			activity,
			seats,
			boxes,
			last,
			cursorAt,
			// It appears once its seat is in place.
			cursorShown: inSeat ? smooth(between(last.arrived, 0.7, 1)) : kept,
			typed: between(u, 0.42, 0.46),
			chevronShown: 1 - smooth(between(u, 1.47, 1.56)),
		};
	}

	// The group for an opening, centred under the short line.
	private originFor({ d, dy }: Opening): Point {
		const { width, height, top, narrow, sheet } = this.layout;
		const { k } = sheet;
		const bottom = narrow ? 10 : 18;
		return {
			x: (width - 193.5 * k - d) / 2 + 42.6 * k,
			y: top + (height - top - bottom - (208.2 * k + d / 2 + dy)) / 2 + 76.2 * k,
		};
	}

	at(u: number): StoryFrame {
		const { width, height, sheet } = this.layout;
		const { k } = sheet;
		const full = HOLDS[HOLDS.length - 1];
		const { cursorAt, cursorShown, typed, chevronShown, last, ...content } = this.content(Math.min(u, full));
		const opening = this.openFor(content.boxes, this.floor(u));
		const origin = this.originFor(opening);
		const corner = { x: origin.x - 44.5 * k, y: origin.y - 79 * k };
		const left = { ...corner, k };
		const right = { x: corner.x + opening.d, y: corner.y + opening.d / 2 + opening.dy, k };

		// 5. The photo opens from the empty seat and takes both brackets with it, past the edges.
		const open = between(u, 2.5, 2.7);
		const z = smooth(open);
		const past = 60;
		const window: [number, number, number, number] = [
			mix(origin.x + last.x, -past, z),
			mix(origin.y + last.y, -past, z),
			mix(origin.x + last.x + last.size, width + past, z),
			mix(origin.y + last.y + last.size, height + past, z),
		];
		if (open > 0) {
			const asks = (r: number, b: number) =>
				Math.max(0, Math.max(r - 105.2 * k, (b - opening.dy + 0.5125 * r - 110 * k) / 1.0125) - opening.d);
			const e = asks(window[2] - origin.x + 6, window[3] - origin.y + 6);
			const i = asks(
				105.2 * k + opening.d - (window[0] - origin.x) + 6,
				54.6 * k + opening.d / 2 + opening.dy - (window[1] - origin.y) + 6,
			);
			right.x += e;
			right.y += e / 2;
			left.x -= i;
			left.y -= i / 2;
		}
		const { face } = this.measures;
		return {
			...content,
			opening,
			origin,
			left,
			right,
			chevron: { ...corner, k, shown: open > 0 ? 0 : chevronShown },
			cursor: {
				x: origin.x + mix(59 * k, cursorAt.x, typed) - 103.5 * k,
				y: origin.y + mix(40 * k, cursorAt.y, typed) - 119 * k,
				k,
				shown: u > full ? 1 - between(u, 2.5, 2.54) : cursorShown,
			},
			photo: {
				open,
				window,
				shift: {
					x: (origin.x + last.x + last.size / 2 - face.x) * (1 - z),
					y: (origin.y + last.y + last.size / 2 - face.y) * (1 - z),
				},
			},
			beats: BEATS.map(([a, b, x, y]) => 125 * (1 - arrive(between(u, a, b))) - 125 * smooth(between(u, x, y))),
			example: between(u, 0.42, 0.48) * (1 - between(u, 2.46, 2.5)),
			caption: between(u, 2.73, 2.78) * (1 - between(u, 2.92, 2.96)),
		};
	}
}
