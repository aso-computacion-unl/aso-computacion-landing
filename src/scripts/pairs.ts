// The pairs of brackets that hold what the visitor is looking at. Each one is a [data-pair] box in its section
// (home.css puts the flat arms at its corners); the section's script says which element it holds and this module keeps
// the box on it. The edges push: when the content grows the bracket is on it at once; when it shrinks or another element
// is held, the bracket slides there. Without GSAP `settle` puts every box straight in its place.
import type { Placement } from '../lib/isotype/geometry';

export type PairName = 'signups' | 'forum' | 'activities';

interface Held {
	el: HTMLElement;
	// The bracket stays on the edges with no weight of its own: whoever moves the element already moves it smoothly.
	fixed?: boolean;
	// 0 to 1: how much of the pair is out.
	shown: number;
	// It lets go and closes on the new element: a slide would cross the words between them.
	cut?: boolean;
}

export const held: Partial<Record<PairName, Held>> = {};

// How far behind a growing edge a bracket may stay, in logo units.
const SLACK = 22;
const SIDES = ['l', 't', 'r', 'b'] as const;
type Box = Record<(typeof SIDES)[number], number>;

export class Pair {
	readonly name: PairName;
	private readonly section: HTMLElement;
	private readonly arm: Element;
	// What is left to slide on each side.
	private readonly rest: Box = { l: 0, t: 0, r: 0, b: 0 };
	private goal?: Box & { el: HTMLElement; width: number };
	private now: Box = { l: 0, t: 0, r: 0, b: 0 };
	private top = 0;
	private k = 1;
	private lastDrawn = '';

	constructor(private readonly box: HTMLElement) {
		this.name = box.dataset.pair as PairName;
		this.section = box.parentElement!;
		this.arm = box.querySelector('.arm-l')!;
	}

	get shown() {
		return held[this.name]?.shown ?? 0;
	}

	// One frame; dt in seconds, 0 to be there at once. Returns whether something moved.
	follow(dt: number): boolean {
		const hold = held[this.name];
		if (!hold) return false;
		const { rest, goal: before } = this;
		const s = this.section.getBoundingClientRect();
		const e = hold.el.getBoundingClientRect();
		const width = document.documentElement.clientWidth;
		const goal = { el: hold.el, width, l: e.left - s.left, t: e.top - s.top, r: e.right - s.left, b: e.bottom - s.top };
		this.goal = goal;
		this.top = s.top + window.scrollY;
		if (!dt || !before || before.width !== width || hold.cut) {
			for (const side of SIDES) rest[side] = 0;
			hold.cut = false;
		} else if (before.el !== hold.el) {
			for (const side of SIDES) rest[side] += before[side] - goal[side];
		} else {
			const slow = Math.exp(-dt * 13);
			for (const side of SIDES) rest[side] = Math.abs(rest[side]) < 0.2 ? 0 : rest[side] * slow;
			if (hold.fixed) rest.r = 0;
			else {
				// A slide from another box is never cut short.
				rest.r = Math.max(Math.min(rest.r, -SLACK * this.k), rest.r + before.r - goal.r);
				if (goal.b < before.b) rest.b += before.b - goal.b;
			}
		}
		this.k = this.arm.getBoundingClientRect().width / 108.9;
		this.now = {
			l: goal.l + rest.l,
			t: goal.t + rest.t,
			r: goal.r + rest.r,
			b: goal.b + rest.b,
		};
		const { l, t, r, b } = this.now;
		const drawn = [l, t, r, b, this.top, this.k * 100].map((v) => v.toFixed(1)).join() + hold.shown;
		if (drawn === this.lastDrawn) return false;
		this.lastDrawn = drawn;
		Object.assign(this.box.style, {
			left: `${l}px`,
			top: `${t}px`,
			width: `${r - l}px`,
			height: `${b - t}px`,
			opacity: String(hold.shown),
		});
		return true;
	}

	// The corners of the official viewBox for each arm, in document px.
	parts(): { left: Placement; right: Placement } {
		const { k, now, top } = this;
		return {
			left: { x: now.l - 44.5 * k, y: top + now.t - 79 * k, k },
			right: { x: now.r - 149.7 * k, y: top + now.b - 133.6 * k, k },
		};
	}
}

export const pairs = [...document.querySelectorAll<HTMLElement>('[data-pair]')].map((box) => new Pair(box));

export function settle() {
	for (const pair of pairs) pair.follow(0);
}
