import { describe, expect, it } from 'vitest';
import { MOTION_QUERIES, planMotion, readMotionEnv, type MotionEnv } from './motion-policy';

const env = (overrides: Partial<MotionEnv> = {}): MotionEnv => ({
	reducedMotion: false,
	lowScreen: false,
	finePointer: true,
	hoverCapable: true,
	...overrides,
});

describe('planMotion', () => {
	it('moves the page and loads Lenis on a desktop with a mouse', () => {
		expect(planMotion(env())).toEqual({ moves: true, lenis: true });
	});

	it('loads nothing when the visitor asks for reduced motion, whatever the device', () => {
		expect(planMotion(env({ reducedMotion: true }))).toEqual({ moves: false, lenis: false });
		expect(planMotion(env({ reducedMotion: true, finePointer: false, hoverCapable: false }))).toEqual({
			moves: false,
			lenis: false,
		});
	});

	it('leaves the page still on a screen too low to pin the story', () => {
		expect(planMotion(env({ lowScreen: true }))).toEqual({ moves: false, lenis: false });
	});

	it('moves the page but keeps the native scroll without a fine pointer that hovers', () => {
		expect(planMotion(env({ finePointer: false, hoverCapable: false }))).toEqual({ moves: true, lenis: false });
		expect(planMotion(env({ finePointer: false })).lenis).toBe(false);
		expect(planMotion(env({ hoverCapable: false })).lenis).toBe(false);
	});
});

describe('readMotionEnv', () => {
	it('asks the browser each query and reports the answers', () => {
		const asked: string[] = [];
		const result = readMotionEnv((query) => {
			asked.push(query);
			return { matches: query === MOTION_QUERIES.finePointer };
		});
		expect(result).toEqual({ reducedMotion: false, lowScreen: false, finePointer: true, hoverCapable: false });
		expect(asked).toEqual(Object.values(MOTION_QUERIES));
	});
});
