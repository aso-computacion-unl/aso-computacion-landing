// The hero as a function of the scroll. Pure: everything depends on `u`, 0 to 1, so it plays the same down and up. The
// mark travels to the centre, its empty slot opens into the photo and the brackets hold the picture all the way.
import { alongAxes, type Placement, type Point } from './geometry';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const between = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

// The slot of `_` in the official drawing, from the corner of its viewBox.
const SLOT = { x: 103.5, y: 118, width: 33, height: 11 };
// The brackets around what they hold: how far the box of each one starts from the corner it holds.
const LEFT = { x: 44.5, y: 79 };
const RIGHT = { x: 149.7, y: 133.6 };

export interface Screen {
	width: number;
	height: number;
	// Where the picture can start: under the header and the title.
	top: number;
	// Where the mark rests in the hero, and the face the photo opens on.
	home: Placement;
	face: Point;
}

export interface Frame {
	left: Placement;
	right: Placement;
	prompt: Placement;
	// 0 to 1: the words of the hero, the prompt of the mark, the title of the photo.
	words: number;
	mark: number;
	title: number;
	photo: {
		open: number;
		window: [left: number, top: number, right: number, bottom: number];
		round: number;
		shift: Point;
	};
}

// The size the framed photo is shown at: whole on a wide screen, nearly square on a phone. Larger than this it is only
// stretched, because the original is 1600 px wide.
export const PHOTO_SHAPE = { wide: 16 / 9, small: 0.86 };

// Where the picture ends up, between the title and the bottom, with room for the brackets.
export function framedPhoto(width: number, height: number, top: number) {
	const small = width <= 760;
	const held = small ? 0.42 : Math.min(0.85, width / 1900);
	const area = {
		left: 42.6 * held + (small ? 6 : 20),
		top: top + 76.2 * held,
		right: width - 34.8 * held - (small ? 10 : 20),
		bottom: height - 73 * held - 12,
	};
	const shape = small ? PHOTO_SHAPE.small : PHOTO_SHAPE.wide;
	const w = Math.min(area.right - area.left, (area.bottom - area.top) * shape);
	const h = w / shape;
	const left = (area.left + area.right - w) / 2;
	const y = (area.top + area.bottom - h) / 2;
	return { held, left, top: y, right: left + w, bottom: y + h };
}

export function heroAt(u: number, { width, height, top, home, face }: Screen): Frame {
	const small = width <= 760;
	const k = Math.min(home.k * 0.8, (height - top) / 230);
	const centre: Placement = { x: (width - 186 * k) / 2, y: (height + top * 0.4 - 209 * k) / 2, k };
	const mark = alongAxes(home, centre, smooth(between(u, 0.04, 0.42)));
	const z = smooth(between(u, 0.38, 0.88));

	const end = framedPhoto(width, height, top);
	const held = end.held;
	const slot = { x: mark.x + SLOT.x * mark.k, y: mark.y + SLOT.y * mark.k };
	const window: Frame['photo']['window'] = [
		mix(slot.x, end.left, z),
		mix(slot.y, end.top, z),
		mix(slot.x + SLOT.width * mark.k, end.right, z),
		mix(slot.y + SLOT.height * mark.k, end.bottom, z),
	];
	const size = mix(mark.k, held, z);
	// The brackets take hold of the photo early, so they frame it and never cover it.
	const hold = smooth(between(z, 0, 0.35));
	return {
		left: {
			x: mix(mark.x, window[0] - LEFT.x * size, hold),
			y: mix(mark.y, window[1] - LEFT.y * size, hold),
			k: size,
		},
		right: {
			x: mix(mark.x, window[2] - RIGHT.x * size, hold),
			y: mix(mark.y, window[3] - RIGHT.y * size, hold),
			k: size,
		},
		prompt: mark,
		words: 1 - between(u, 0.02, 0.2),
		mark: 1 - between(u, 0.36, 0.42),
		title: between(u, 0.78, 0.92),
		photo: {
			open: z,
			window,
			round: mix((SLOT.height * mark.k) / 2, small ? 28 : 44, z),
			// It opens on a face; framed, the picture is in its place.
			shift: {
				x: mix((window[0] + window[2]) / 2 - face.x, 0, z),
				y: mix((window[1] + window[3]) / 2 - face.y, 0, z),
			},
		},
	};
}
