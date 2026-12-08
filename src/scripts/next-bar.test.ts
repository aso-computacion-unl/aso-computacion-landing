import { describe, expect, it } from 'vitest';
import { barShows, type BarView } from './next-bar';

// The bar's rule on a 900px window whose bar takes the band from 820px down.
const view = (overrides: Partial<BarView> = {}): BarView => ({
	viewport: 900,
	barTop: 820,
	heroBottom: -400,
	ticket: { top: -2000, bottom: -1600 },
	footerTop: 3000,
	...overrides,
});

describe('barShows', () => {
	it('shows once the hero has scrolled away and nothing it would hide is on screen', () => {
		expect(barShows(view())).toBe(true);
		expect(barShows(view({ ticket: undefined }))).toBe(true);
	});

	it('stays off while the hero still fills the window', () => {
		expect(barShows(view({ heroBottom: 600 }))).toBe(false);
		expect(barShows(view({ heroBottom: 269 }))).toBe(true);
	});

	it('hides while its ticket is on screen, even partly', () => {
		expect(barShows(view({ ticket: { top: 850, bottom: 1300 } }))).toBe(false);
		expect(barShows(view({ ticket: { top: -300, bottom: 10 } }))).toBe(false);
		expect(barShows(view({ ticket: { top: 900, bottom: 1300 } }))).toBe(true);
	});

	it('hides once the footer comes up', () => {
		expect(barShows(view({ footerTop: 899 }))).toBe(false);
	});

	it('never covers the focused element', () => {
		expect(barShows(view({ focus: { top: 800, bottom: 850 } }))).toBe(false);
		expect(barShows(view({ focus: { top: 860, bottom: 900 } }))).toBe(false);
		expect(barShows(view({ focus: { top: 200, bottom: 260 } }))).toBe(true);
		// Off screen below: nothing to cover.
		expect(barShows(view({ focus: { top: 1200, bottom: 1250 } }))).toBe(true);
	});
});
