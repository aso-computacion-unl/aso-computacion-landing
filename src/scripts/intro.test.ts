import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INTRO_SEEN, introPace } from './intro';

describe('introPace', () => {
	it('plays at its own pace when there is time for all of it before the reveal fallback', () => {
		expect(introPace(0.3)).toBe(1);
		expect(introPace(0.7)).toBe(1);
	});

	it('plays faster when it starts late, so it still ends before the fallback', () => {
		const pace = introPace(1.5)!;
		expect(pace).toBeGreaterThan(1);
		// 2.2 s of intro squeezed into what is left before 2.9 s.
		expect(1.5 + 2.2 / pace).toBeCloseTo(2.9);
	});

	it('is skipped when too little time is left', () => {
		expect(introPace(2.2)).toBeNull();
		expect(introPace(5)).toBeNull();
	});
});

// Intro.astro inlines the script that opts the home in to the intro. This runs it against a fake root.
const component = readFileSync(new URL('../components/Intro.astro', import.meta.url), 'utf8');
const optIn = component.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];

function runOptIn({ motion = true, hash = '', seen = false, blocked = false } = {}) {
	const classes = new Set(motion ? ['js', 'motion'] : ['js']);
	const root = {
		classList: { add: (name: string) => classes.add(name), contains: (name: string) => classes.has(name) },
	};
	const storage = {
		getItem: (key: string) => {
			if (blocked) throw new Error('blocked');
			return seen && key === INTRO_SEEN ? '1' : null;
		},
	};
	new Function('document', 'location', 'sessionStorage', optIn!)({ documentElement: root }, { hash }, storage);
	return classes.has('is-intro');
}

describe('intro opt-in script', () => {
	it('opts in on a first visit with motion', () => {
		expect(runOptIn()).toBe(true);
	});

	it('stays out under reduced motion (no `motion` class), once seen, for a #section and without storage', () => {
		expect(runOptIn({ motion: false })).toBe(false);
		expect(runOptIn({ seen: true })).toBe(false);
		expect(runOptIn({ hash: '#foro' })).toBe(false);
		expect(runOptIn({ blocked: true })).toBe(false);
	});
});
