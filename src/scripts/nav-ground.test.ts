import { afterEach, describe, expect, it, vi } from 'vitest';
import { initNavGround } from './nav-ground';

// Sections one under the other, each of a height, seen from a scroll position; the header is 76px tall.
function page() {
	let y = 0;
	const place = (ground: string, top: number, height: number) => ({
		dataset: { ground },
		getBoundingClientRect: () => ({ top: top - y, bottom: top + height - y }),
	});
	const grounds = [place('blue', 0, 4000), place('gold', 4000, 1000), place('navy', 5000, 1000)];
	const listeners: Record<string, () => void> = {};
	vi.stubGlobal('window', {
		addEventListener: (name: string, run: () => void) => (listeners[name] = run),
	});
	vi.stubGlobal('document', {
		querySelectorAll: () => grounds,
	});
	const nav = { offsetHeight: 76, dataset: {} as Record<string, string> };
	initNavGround(nav as unknown as HTMLElement);
	return {
		nav,
		scrollTo(to: number) {
			y = to;
			listeners.scroll();
		},
	};
}

describe('initNavGround', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('takes the ground of the section under the header, down and up', () => {
		const { nav, scrollTo } = page();
		expect(nav.dataset.ground).toBe('blue');
		scrollTo(3990);
		expect(nav.dataset.ground).toBe('gold');
		scrollTo(5200);
		expect(nav.dataset.ground).toBe('navy');
		scrollTo(3000);
		expect(nav.dataset.ground).toBe('blue');
	});
});
