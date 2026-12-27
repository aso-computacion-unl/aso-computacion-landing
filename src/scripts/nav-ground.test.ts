import { afterEach, describe, expect, it, vi } from 'vitest';
import { initNavGround } from './nav-ground';

// Sections one under the other, each of a height, seen from a scroll position; the header is 76px tall.
function page(moves: boolean) {
	let y = 0;
	const place = (ground: string, top: number, height: number) => ({
		dataset: { ground },
		getBoundingClientRect: () => ({ top: top - y, bottom: top + height - y }),
	});
	const story = place('blue', 0, 4000);
	const grounds = [story, place('gold', 4000, 1000), place('navy', 5000, 1000)];
	const listeners: Record<string, () => void> = {};
	vi.stubGlobal('window', {
		innerHeight: 900,
		addEventListener: (name: string, run: () => void) => (listeners[name] = run),
	});
	vi.stubGlobal('document', {
		documentElement: { classList: { contains: () => moves } },
		querySelectorAll: () => grounds,
		querySelector: () => story,
	});
	const nav = { offsetHeight: 76, dataset: {} as Record<string, string>, clear: false, classList: {} };
	nav.classList = { toggle: (_: string, on: boolean) => (nav.clear = on) };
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
		const { nav, scrollTo } = page(true);
		expect(nav.dataset.ground).toBe('blue');
		scrollTo(3990);
		expect(nav.dataset.ground).toBe('gold');
		scrollTo(5200);
		expect(nav.dataset.ground).toBe('navy');
		scrollTo(3000);
		expect(nav.dataset.ground).toBe('blue');
	});

	it('has no ground of its own only over the pinned story', () => {
		const { nav, scrollTo } = page(true);
		expect(nav.clear).toBe(true);
		scrollTo(3200);
		expect(nav.clear).toBe(false);
		expect(page(false).nav.clear).toBe(false);
	});
});
