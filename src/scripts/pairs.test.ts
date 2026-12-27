import { beforeEach, describe, expect, it, vi } from 'vitest';

// Stand-ins for the section, its pair and what it holds; the page is scrolled 100px. The module reads the pairs of the
// page when it is imported.
interface Rect {
	left: number;
	top: number;
	right: number;
	bottom: number;
}
const thing = (rect: Rect) => ({ rect, getBoundingClientRect: () => rect }) as unknown as HTMLElement & { rect: Rect };

async function load() {
	const style: Record<string, string> = {};
	const section = thing({ left: 0, top: 200, right: 1000, bottom: 900 });
	const box = {
		dataset: { pair: 'forum' },
		parentElement: section,
		style,
		// An arm at one px per logo unit.
		querySelector: () => ({ getBoundingClientRect: () => ({ width: 108.9 }) }),
	};
	vi.stubGlobal('document', { documentElement: { clientWidth: 1000 }, querySelectorAll: () => [box] });
	vi.stubGlobal('window', { scrollY: 100 });
	const { held, pairs, settle } = await import('./pairs');
	return { style, pair: pairs[0], held, settle };
}
const FRAME = 1 / 60;

describe('pairs', () => {
	beforeEach(() => vi.resetModules());

	it('does nothing while its section holds nothing', async () => {
		const { pair, style, settle } = await load();
		settle();
		expect(pair.follow(FRAME)).toBe(false);
		expect(pair.shown).toBe(0);
		expect(style).toEqual({});
	});

	it('settles at once on what is held, inside its section', async () => {
		const { held, settle, style, pair } = await load();
		held.forum = { el: thing({ left: 50, top: 300, right: 450, bottom: 600 }), shown: 1 };
		settle();
		expect(style).toMatchObject({ left: '50px', top: '100px', width: '400px', height: '300px', opacity: '1' });
		// The arms stand at its corners, in document px.
		const { left, right } = pair.parts();
		expect(left.k).toBeCloseTo(1);
		expect(left.x).toBeCloseTo(50 - 44.5);
		expect(left.y).toBeCloseTo(300 + 100 - 79);
		expect(right.x).toBeCloseTo(450 - 149.7);
		expect(right.y).toBeCloseTo(600 + 100 - 133.6);
	});

	it('says whether something moved, so nothing is drawn for nothing', async () => {
		const { held, pair } = await load();
		held.forum = { el: thing({ left: 50, top: 300, right: 450, bottom: 600 }), shown: 1 };
		expect(pair.follow(FRAME)).toBe(true);
		expect(pair.follow(FRAME)).toBe(false);
	});

	it('slides to another element, a little less every frame, and arrives', async () => {
		const { held, pair, style } = await load();
		held.forum = { el: thing({ left: 50, top: 300, right: 450, bottom: 400 }), shown: 1 };
		pair.follow(0);
		held.forum = { el: thing({ left: 50, top: 500, right: 450, bottom: 600 }), shown: 1 };
		pair.follow(FRAME);
		expect(style.top).toBe('100px');
		const tops: number[] = [];
		for (let i = 0; i < 90; i += 1) {
			pair.follow(FRAME);
			tops.push(parseFloat(style.top));
		}
		expect(tops).toEqual([...tops].sort((a, b) => a - b));
		expect(tops.at(-1)).toBe(300);
	});

	it('lets go and closes on the next one when a slide would cross the words between them', async () => {
		const { held, pair, style } = await load();
		held.forum = { el: thing({ left: 50, top: 300, right: 450, bottom: 400 }), shown: 1 };
		pair.follow(0);
		held.forum = { el: thing({ left: 50, top: 500, right: 450, bottom: 600 }), shown: 0.2, cut: true };
		pair.follow(FRAME);
		expect(style).toMatchObject({ top: '300px', opacity: '0.2' });
		expect(held.forum.cut).toBe(false);
	});

	it('is on a growing edge at once and slides back from a shrinking one', async () => {
		const { held, pair, style } = await load();
		const el = thing({ left: 50, top: 300, right: 450, bottom: 400 });
		held.forum = { el, shown: 1 };
		pair.follow(0);
		el.rect.bottom = 500;
		pair.follow(FRAME);
		expect(style.height).toBe('200px');
		el.rect.bottom = 400;
		pair.follow(FRAME);
		expect(parseFloat(style.height)).toBeGreaterThan(150);
		for (let i = 0; i < 90; i += 1) pair.follow(FRAME);
		expect(style.height).toBe('100px');
	});

	it('goes straight to its place when the window changes', async () => {
		const { held, pair, style } = await load();
		held.forum = { el: thing({ left: 50, top: 300, right: 450, bottom: 400 }), shown: 1 };
		pair.follow(0);
		vi.stubGlobal('document', { documentElement: { clientWidth: 700 } });
		held.forum = { el: thing({ left: 20, top: 500, right: 300, bottom: 600 }), shown: 1 };
		pair.follow(FRAME);
		expect(style).toMatchObject({ left: '20px', top: '300px', width: '280px' });
	});
});
