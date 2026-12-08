import { describe, expect, it } from 'vitest';
import { currentSection } from './toc';

// Three sections on a window whose reading line sits at 200px.
describe('currentSection', () => {
	it('is the last section whose top has passed the reading line', () => {
		expect(currentSection([-900, -100, 600], 200, false)).toBe(1);
		expect(currentSection([-900, 150, 600], 200, false)).toBe(1);
		expect(currentSection([-900, -400, 200], 200, false)).toBe(2);
	});

	it('is none while the first section is still below the line', () => {
		expect(currentSection([400, 1200, 2000], 200, false)).toBe(-1);
	});

	it('is the last section at the end of the page, even when it never reaches the line', () => {
		expect(currentSection([-900, -100, 500], 200, true)).toBe(2);
	});
});
