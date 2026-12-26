// What motion a visitor's device gets. Pure: Layout.astro takes the same decision before the first paint (`html.moves`,
// motion-boot.test.ts keeps both equal) and home.ts loads what the plan asks for.
//   - Reduced motion or a landscape phone: nothing is loaded; the story is a list of stills and the mark is flat.
//   - Otherwise GSAP and the 3D mark play the page (home-motion.ts).
//   - Lenis (smooth scroll) only where a mouse is the main input; touch scrolling stays native.

export const MOTION_QUERIES = {
	reducedMotion: '(prefers-reduced-motion: reduce)',
	lowScreen: '(max-height: 559px) and (min-width: 561px)',
	finePointer: '(pointer: fine)',
	hoverCapable: '(hover: hover)',
} as const;

export type MotionEnv = Record<keyof typeof MOTION_QUERIES, boolean>;

export interface MotionPlan {
	moves: boolean;
	lenis: boolean;
}

export function planMotion({ reducedMotion, lowScreen, finePointer, hoverCapable }: MotionEnv): MotionPlan {
	const moves = !reducedMotion && !lowScreen;
	return { moves, lenis: moves && finePointer && hoverCapable };
}

export function readMotionEnv(match: (query: string) => { matches: boolean }): MotionEnv {
	return {
		reducedMotion: match(MOTION_QUERIES.reducedMotion).matches,
		lowScreen: match(MOTION_QUERIES.lowScreen).matches,
		finePointer: match(MOTION_QUERIES.finePointer).matches,
		hoverCapable: match(MOTION_QUERIES.hoverCapable).matches,
	};
}
