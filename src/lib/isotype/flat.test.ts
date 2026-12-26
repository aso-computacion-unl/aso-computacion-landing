import { describe, expect, it } from 'vitest';
import { walls } from './flat';

// A 10 x 10 square, corner on (300, 200).
const square = 'M300 200 L310 200 L310 210 L300 210 Z';
const reversed = 'M300 200 L300 210 L310 210 L310 200 Z';

describe('the flat walls of the mark', () => {
	it('draws only the walls that face right and down, one axis away from the front', () => {
		const { right, under } = walls(square);
		expect(right).toBe('M310.00 200.00L310.00 210.00L319.20 214.60L319.20 204.60Z');
		expect(under).toBe('M310.00 210.00L300.00 210.00L309.20 214.60L319.20 214.60Z');
	});

	it('does not depend on the direction the outline is written in', () => {
		const count = (d: string) => [walls(d).right, walls(d).under].map((path) => path.split('Z').length - 1);
		expect(count(reversed)).toEqual(count(square));
	});
});
