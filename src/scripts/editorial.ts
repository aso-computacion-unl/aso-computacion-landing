// Pure helpers of the editorial motion layer (the choreography itself lives in editorial-motion.ts).

// How far a card dealt in leans before it settles, in degrees: alternating sides, small enough to read as a card.
export const DEAL_TILTS = [-3, 2, -1.5];

export const dealTilt = (index: number) => DEAL_TILTS[index % DEAL_TILTS.length];

interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

// A magnetic button follows the pointer by a fraction of its distance to the centre (more vertically than
// horizontally, since the button is wide), and never by more than a fraction of its own size.
const PULL = { x: 0.12, y: 0.2 };

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export function magnetOffset(box: Box, pointer: { x: number; y: number }) {
	const dx = pointer.x - (box.left + box.width / 2);
	const dy = pointer.y - (box.top + box.height / 2);
	return { x: clamp(dx * PULL.x, box.width * PULL.x), y: clamp(dy * PULL.y, box.height * PULL.y) };
}

// The line's head on the pinned Actividades track: on screen it travels from 15% to 85% of the viewport while the track
// slides `distance` to the left; `x` is how far along the track it has reached (a stop at or before it is passed).
export function trackHead(progress: number, distance: number, width: number) {
	const scale = 0.15 + 0.7 * progress;
	return { scale, x: progress * distance + width * scale };
}

// Where the pinned Nosotros stage holds its top, as a fraction of the viewport's height down from its top.
export const US_PIN_TOP = 0.15;

// Whether the pinned Nosotros stage shows all of its copy (the intro, the counter and the tallest pillar, as laid out
// pinned): held `US_PIN_TOP` down the viewport, it must end inside it. When it does not, a pillar's lower lines would
// never come into view, so the stage stays static and the page scrolls through it. (The photo frame is capped at 66vh in
// global.css, so it always fits.)
export function stageFits(copy: number, viewport: number) {
	return viewport * US_PIN_TOP + copy <= viewport;
}

// The page scroll at which a stop of the pinned track (`left`, its offset along the track) shows a little in from the
// left edge: the track slides `distance` while the page scrolls from `start` to `end`.
export function trackScroll(left: number, distance: number, width: number, start: number, end: number) {
	if (distance <= 0) return start;
	const x = Math.min(distance, Math.max(0, left - width * 0.1));
	return start + (x / distance) * (end - start);
}
