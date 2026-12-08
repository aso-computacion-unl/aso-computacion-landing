import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initEditorial, type EditorialKit } from './editorial-motion';

// The editorial layer against a fake document and a recording stand-in for GSAP: the tests run in Node, without a browser.
const HERO_LINES = '.hero .hero-line > span';
const HERO_RISE = '.hero .hero-meta > *, .hero .hero-cta, .hero .hero-mini, .hero .hero-cap';

// `hero: false` is any page but the home: it has no hero.
function kitWith(overrides: Partial<EditorialKit> = {}, { hero = true } = {}) {
	const lines = [{ textContent: 'Entérate de' }, { textContent: 'lo que pasa en' }, { textContent: 'Computación.' }];
	vi.stubGlobal('document', {
		fonts: undefined,
		documentElement: { classList: { remove: vi.fn() } },
		querySelector: (selector: string) => (hero && selector === '.hero' ? {} : null),
		querySelectorAll: (selector: string) => (hero && selector === HERO_LINES ? lines : []),
		addEventListener: vi.fn(),
	});
	// Every step of a timeline, as [method, target, vars...].
	const steps: unknown[][] = [];
	const timeline = {
		to: (...args: unknown[]) => (steps.push(['to', ...args]), timeline),
		fromTo: (...args: unknown[]) => (steps.push(['fromTo', ...args]), timeline),
	};
	const gsap = { set: vi.fn(), to: vi.fn(), from: vi.fn(), fromTo: vi.fn(), timeline: vi.fn(() => timeline) };
	const reveal = vi.fn();
	const kit = {
		gsap,
		ScrollTrigger: { create: vi.fn() },
		SplitText: null,
		plan: { gsap: true, lenis: false, magnetic: false },
		reveal,
		late: false,
		...overrides,
	} as unknown as EditorialKit;
	return { kit, gsap, reveal, lines, steps };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const revealed = (reveal: ReturnType<typeof vi.fn>) => reveal.mock.calls.map(([selector]) => selector);

describe('initEditorial', () => {
	beforeEach(() => vi.useRealTimers());
	afterEach(() => vi.unstubAllGlobals());

	it('raises the headline lines, opens the photo frame and then brings in the rest of the hero', async () => {
		const { kit, gsap, reveal, lines, steps } = kitWith();
		initEditorial(kit);
		await settle();
		// The lines and the frame are hidden by the CSS pre-motion state: they show at their start pose.
		expect(gsap.set).toHaveBeenCalledWith(lines, { visibility: 'visible', yPercent: 115 });
		expect(gsap.set).toHaveBeenCalledWith(
			'.hero .hero-frame',
			expect.objectContaining({ visibility: 'visible', clipPath: 'inset(100% 0% 0% 0%)' }),
		);
		expect(steps.map(([method, target]) => [method, target])).toEqual([
			['to', lines],
			['to', '.hero .hero-frame'],
			['fromTo', '.hero .hero-frame img'],
			['fromTo', HERO_RISE],
		]);
		expect(steps[0][2]).toEqual(expect.objectContaining({ yPercent: 0 }));
		expect(steps[1][2]).toEqual(expect.objectContaining({ clipPath: 'inset(0% 0% 0% 0%)' }));
		expect(steps[2].slice(2, 4)).toEqual([{ scale: 1.25 }, expect.objectContaining({ scale: 1 })]);
		expect(steps[3][3]).toEqual(expect.objectContaining({ opacity: 1, y: 0 }));
		expect(revealed(reveal)).toEqual(expect.arrayContaining(['.tk-item', '.news-fig', '.board-fig', '.forum-in']));
	});

	it('does not animate a hero on a page without one, but still sets up the other moments', async () => {
		const { kit, gsap, reveal, steps } = kitWith({}, { hero: false });
		initEditorial(kit);
		await settle();
		// GSAP warns about every target it does not find: the news, privacy and 404 pages have no hero.
		expect(gsap.set).not.toHaveBeenCalled();
		expect(gsap.timeline).not.toHaveBeenCalled();
		expect(steps).toEqual([]);
		expect(revealed(reveal)).toEqual(expect.arrayContaining(['.tk-item', '.news-fig', '.board-fig', '.forum-in']));
	});

	it('leaves the hero alone on a late start but still sets up the other moments', async () => {
		const { kit, gsap, reveal, steps } = kitWith({ late: true });
		initEditorial(kit);
		await settle();
		// The page was revealed already: the headline, photo and actions must not be hidden again or restarted.
		expect(gsap.set).not.toHaveBeenCalled();
		expect(gsap.timeline).not.toHaveBeenCalled();
		expect(steps).toEqual([]);
		expect(revealed(reveal)).toEqual(expect.arrayContaining(['.tk-item', '.news-fig', '.board-fig', '.forum-in']));
	});
});
