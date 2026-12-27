import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	alongAxes,
	blockMatrix,
	DEPTH,
	isClockwise,
	offsetOutline,
	outline,
	PARTS,
	pathsOf,
	project,
	RISE,
	VIEW,
} from './geometry';

const file = (name: string) => readFileSync(new URL(`../../assets/brand/${name}.svg`, import.meta.url), 'utf8');
const files = ['isotype-white', 'isotype-color'];

describe('the official outlines', () => {
	it('has the four parts in both files, inside the official viewBox', () => {
		for (const name of files) {
			const paths = pathsOf(file(name));
			expect(paths).toHaveLength(PARTS.length);
			for (const d of paths) {
				const points = outline(d);
				expect(points.length).toBeGreaterThanOrEqual(6);
				for (const { x, y } of points) {
					expect(x).toBeGreaterThan(0);
					expect(x).toBeLessThan(VIEW.width);
					expect(-y).toBeGreaterThan(0);
					expect(-y).toBeLessThan(VIEW.height);
				}
			}
		}
	});

	it('keeps the corners of a straight part and closes the outline without repeating a point', () => {
		const [left] = pathsOf(file('isotype-white'));
		const points = outline(left);
		expect(points).toHaveLength(6);
		expect(points[0].x).toBeCloseTo(387.747 - VIEW.x, 6);
		expect(points[0].y).toBeCloseTo(VIEW.y - 167.937, 6);
	});

	it('grows and shrinks a parallel outline whatever its direction', () => {
		const square = [
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 10, y: 10 },
			{ x: 0, y: 10 },
		];
		expect(isClockwise(square)).toBe(false);
		for (const points of [square, [...square].reverse()]) {
			const xs = offsetOutline(points, 1).map((p) => p.x);
			expect([Math.min(...xs), Math.max(...xs)]).toEqual([-1, 11]);
			const inner = offsetOutline(points, -1).map((p) => p.y);
			expect([Math.min(...inner), Math.max(...inner)]).toEqual([1, 9]);
		}
	});
});

describe('the mark is always upright', () => {
	// Every place and lift a part can take must show the official drawing: the same outline, scaled once and moved.
	it('projects the front as the official outline at one uniform scale, with no turn and no shear', () => {
		for (const name of files) {
			for (const d of pathsOf(file(name))) {
				const points = outline(d);
				for (const place of [
					{ x: 0, y: 0, k: 1 },
					{ x: 812.5, y: 140, k: 3.1 },
					{ x: -300, y: 2400, k: 0.37 },
				]) {
					for (const lift of [0.01, 0.4, 1]) {
						const matrix = blockMatrix(place, lift);
						for (const point of points) {
							const seen = project(matrix, point);
							expect(seen.x).toBeCloseTo(place.x + point.x * place.k, 6);
							expect(seen.y).toBeCloseTo(place.y - point.y * place.k, 6);
						}
					}
				}
			}
		}
	});

	it('extrudes to the lower right along the 26.6 degree axis, in proportion to the lift', () => {
		for (const lift of [0.25, 1]) {
			const matrix = blockMatrix({ x: 10, y: 20, k: 2 }, lift);
			const front = project(matrix, { x: 5, y: -5 });
			const back = project(matrix, { x: 5, y: -5 }, -RISE);
			expect(back.x - front.x).toBeCloseTo(DEPTH.x * 2 * lift, 6);
			expect(back.y - front.y).toBeCloseTo(DEPTH.y * 2 * lift, 6);
		}
		expect((Math.atan2(DEPTH.y, DEPTH.x) * 180) / Math.PI).toBeCloseTo(26.565, 2);
	});
});

describe('alongAxes', () => {
	const slopes = (from: { x: number; y: number; k: number }, to: { x: number; y: number; k: number }) => {
		const found = new Set<string>();
		let last = alongAxes(from, to, 0);
		for (let i = 1; i <= 400; i += 1) {
			const next = alongAxes(from, to, i / 400);
			const dx = Math.abs(next.x - last.x);
			const dy = Math.abs(next.y - last.y);
			last = next;
			if (dx + dy < 1e-9) continue;
			found.add(dx < 1e-6 ? 'vertical' : (dy / dx).toFixed(2));
		}
		return [...found];
	};

	it('starts and ends where it should, with the scale in between', () => {
		const a = { x: 0, y: 0, k: 1 };
		const b = { x: 100, y: -300, k: 3 };
		expect(alongAxes(a, b, 0)).toEqual(a);
		expect(alongAxes(a, b, 1)).toEqual(b);
		expect(alongAxes(a, b, 0.5).k).toBe(2);
	});

	it('only ever moves along the two diagonals or the vertical', () => {
		const from = { x: 0, y: 0, k: 1 };
		for (const [x, y] of [
			[400, 30],
			[-400, 30],
			[400, -30],
			[-400, -30],
			[60, 500],
			[-60, -500],
			[300, 0],
		]) {
			const seen = slopes(from, { x, y, k: 1 });
			// The one step that turns the corner mixes both directions.
			expect(seen.filter((slope) => slope === '0.50' || slope === 'vertical').length, `${x},${y}`).toBeGreaterThan(0);
			expect(seen.length, `${x},${y}: ${seen}`).toBeLessThanOrEqual(3);
		}
	});

	it('stays put when there is nowhere to go', () => {
		const place = { x: 5, y: 6, k: 2 };
		expect(alongAxes(place, place, 0.5)).toEqual(place);
	});
});
