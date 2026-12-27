import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Layout.astro inlines the script that pins the story of the home before the first paint (`html.moves`) and takes it
// back if the page's script never starts. This runs that script against a fake root and fake timers.
const layout = readFileSync(new URL('../layouts/Layout.astro', import.meta.url), 'utf8');
const bootScript = [...layout.matchAll(/<script is:inline>([\s\S]*?)<\/script>/g)]
	.map((match) => match[1])
	.find((body) => body.includes('homeReady'));

function runBoot({ still = false, webgl = true } = {}) {
	const classes = new Set<string>();
	const root = {
		dataset: {} as Record<string, string>,
		classList: { add: (name: string) => classes.add(name), remove: (name: string) => classes.delete(name) },
	};
	const asked: string[] = [];
	const window = {
		matchMedia: (query: string) => {
			asked.push(query);
			return { matches: still };
		},
		...(webgl ? { WebGL2RenderingContext: class {} } : {}),
	};
	new Function('document', 'window', bootScript!)({ documentElement: root }, window);
	return { root, classes, asked };
}

describe('inline story boot script', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('is present in Layout.astro', () => {
		expect(bootScript).toBeDefined();
	});

	it('pins the story, but not under reduced motion, on a landscape phone or without WebGL', () => {
		const { classes, asked } = runBoot();
		expect([...classes]).toEqual(['moves']);
		expect(asked).toEqual(['(prefers-reduced-motion: reduce), (max-height: 559px) and (min-width: 561px)']);
		expect([...runBoot({ still: true }).classes]).toEqual([]);
		expect([...runBoot({ webgl: false }).classes]).toEqual([]);
	});

	it('goes back to the stills when the page script has not started after four seconds', () => {
		const { classes } = runBoot();
		vi.advanceTimersByTime(3999);
		expect(classes.has('moves')).toBe(true);
		vi.advanceTimersByTime(1);
		expect(classes.has('moves')).toBe(false);
	});

	it('leaves the story alone once the page script runs', () => {
		const { root, classes } = runBoot();
		root.dataset.homeReady = 'true';
		vi.advanceTimersByTime(10_000);
		expect(classes.has('moves')).toBe(true);
	});
});
