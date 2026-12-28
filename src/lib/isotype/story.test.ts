import { describe, expect, it } from 'vitest';
import { heroAt, type Screen } from './story';

const steps = Array.from({ length: 101 }, (_, i) => i / 100);
const SCREENS: Screen[] = [
	{ width: 1440, height: 900, top: 170, home: { x: 800, y: 210, k: 3 }, face: { x: 620, y: 330 } },
	{ width: 390, height: 664, top: 140, home: { x: 90, y: 220, k: 1.6 }, face: { x: 300, y: 250 } },
];

describe('the hero with the scroll', () => {
	it.each(SCREENS)('starts whole, in its place, with the photo closed at $width', (screen) => {
		const { left, right, prompt, words, mark, title, photo } = heroAt(0, screen);
		for (const part of [left, right, prompt]) expect(part).toEqual(screen.home);
		expect([words, mark, title, photo.open]).toEqual([1, 1, 0, 0]);
	});

	it.each(SCREENS)('ends with the brackets around the photo, inside the screen at $width', (screen) => {
		const { left, right, words, mark, title, photo } = heroAt(1, screen);
		const [l, t, r, b] = photo.window;
		expect([words, mark, title, photo.open]).toEqual([0, 0, 1, 1]);
		expect(left.x).toBeLessThan(l);
		expect(left.y).toBeLessThan(t);
		expect(left.x).toBeGreaterThanOrEqual(0 - 2 * left.k);
		expect(right.x + 184.5 * right.k).toBeLessThanOrEqual(screen.width);
		expect(t).toBeGreaterThanOrEqual(screen.top);
		expect(b).toBeLessThan(screen.height);
		expect(r - l).toBeGreaterThan(screen.width * 0.7);
	});

	it.each(SCREENS)('only opens, and keeps both brackets at one size at $width', (screen) => {
		let before = 0;
		for (const u of steps) {
			const { left, right, photo } = heroAt(u, screen);
			expect(right.k).toBe(left.k);
			if (photo.open > 0) {
				const wide = photo.window[2] - photo.window[0];
				expect(wide).toBeGreaterThanOrEqual(before);
				before = wide;
			}
		}
	});
});
