import { describe, expect, it } from 'vitest';
import { BEATS, GONE, HOLDS, LENGTH, Story, storyLayout, type StoryMeasures } from './story';

// Words of a plausible size for each layout, in design units times q.
function storyAt(width: number, height: number) {
	const layout = storyLayout(width, height, width > 760 ? 160 : 112);
	const { q, narrow } = layout;
	const of = (wide: number, small: number) => (narrow ? small : wide) * q;
	const line = (letters: number, size: number) => {
		const stops = Array.from({ length: letters + 1 }, (_, i) => (i * size) / letters);
		return { x: 0, stops, width: size };
	};
	const measures: StoryMeasures = {
		letters: [line(4, of(120, 60)), line(9, of(290, 145)), line(14, of(390, 190))],
		replies: [
			[of(560, 290), of(44, 40)],
			[of(620, 290), of(44, 40)],
			[of(780, 290), of(44, 40)],
		],
		date: [of(760, 260), of(255, narrow ? 258 : 255)],
		activity: [of(520, 270), of(51, 27)],
		face: { x: width / 2, y: height / 2 },
	};
	return new Story(layout, measures);
}
const steps = Array.from({ length: 393 }, (_, i) => i / 100);
const SCREENS: [number, number][] = [
	[1870, 917],
	[1440, 900],
	[390, 844],
	[390, 664],
];

describe('the story of the home', () => {
	it('never has two short lines readable at once', () => {
		for (const u of steps) expect(BEATS.filter(([a, , , y]) => u > a && u < y).length, `u ${u}`).toBeLessThanOrEqual(1);
		expect(BEATS.at(-1)![3]).toBeLessThan(LENGTH);
		expect(HOLDS.every((hold) => hold < GONE)).toBe(true);
	});

	it.each(SCREENS)('is the same going down and up at %ix%i', (width, height) => {
		const story = storyAt(width, height);
		const down = steps.map((u) => JSON.stringify(story.at(u)));
		const up = steps.toReversed().map((u) => JSON.stringify(story.at(u)));
		expect(up.reverse()).toEqual(down);
	});

	it.each(SCREENS)(
		'keeps one scale for the four parts and slides the bracket on its axes at %ix%i',
		(width, height) => {
			const story = storyAt(width, height);
			for (const u of steps) {
				const { left, right, chevron, cursor, opening } = story.at(u);
				for (const part of [right, chevron, cursor]) expect(part.k).toBe(left.k);
				if (u > 2.5) continue;
				expect(right.x - left.x).toBeCloseTo(opening.d, 6);
				expect(right.y - left.y).toBeCloseTo(opening.d / 2 + opening.dy, 6);
			}
		},
	);

	it('only opens until the photo, pushed by what comes in', () => {
		const story = storyAt(1440, 900);
		const widths = HOLDS.map((hold) => story.at(hold).opening.d);
		expect([...widths].sort((a, b) => a - b)).toEqual(widths);
		expect(widths[0]).toBeGreaterThan(0);
	});

	it.each(SCREENS)('fits the whole settled group on the screen at %ix%i', (width, height) => {
		const story = storyAt(width, height);
		for (const hold of HOLDS) {
			const { left, right } = story.at(hold);
			const { k } = left;
			expect(left.x + 1.9 * k).toBeGreaterThanOrEqual(0);
			expect(right.x + 184.5 * k).toBeLessThanOrEqual(width);
		}
	});

	it('ends with every seat taken but one, then the photo fills the screen', () => {
		const story = storyAt(1440, 900);
		expect(story.at(2.48).seats).toHaveLength(25);
		const { photo } = story.at(2.7);
		expect(photo.open).toBe(1);
		expect(photo.window[0]).toBeLessThan(0);
		expect(photo.window[2]).toBeGreaterThan(1440);
		expect(photo.shift.x).toBeCloseTo(0);
	});
});
