// The intro's choreography (src/components/Intro.astro), run by editorial-motion.ts once GSAP is loaded: the line draws
// across while the count runs from the founding year to this one and the wordmark rises; then everything lifts away, the
// curtain opens upwards and, as it opens, the hero's own entrance starts (the promise resolves). Any key, click, wheel,
// touch or scroll speeds the exit up. The curtain must be gone before the layout's three-second reveal fallback
// (Layout.astro): a late start skips it, and one that starts with less time left plays it faster or not at all.
import type { gsap as Gsap } from 'gsap';

// Seen once in this session: the inline script of Intro.astro does not opt in again.
export const INTRO_SEEN = 'aso-intro';

// Seconds: the whole intro at its own pace, the reveal fallback it must end before (from the start of the navigation),
// and the least time worth playing it in.
const LENGTH = 2.2;
const LIMIT = 2.9;
const LEAST = 0.8;

// How much faster than its own pace the intro plays when it starts `elapsed` seconds into the visit, or null to skip it.
export function introPace(elapsed: number): number | null {
	const left = LIMIT - elapsed;
	if (left < LEAST) return null;
	return Math.max(1, LENGTH / left);
}

const SKIPS = ['pointerdown', 'wheel', 'touchstart', 'keydown', 'scroll'] as const;

// Resolves when the hero may start: right away when there is no intro to play.
export function playIntro(gsap: typeof Gsap, late: boolean): Promise<void> {
	const intro = document.querySelector<HTMLElement>('[data-intro]');
	if (!intro) return Promise.resolve();
	const root = document.documentElement;
	const off = () => {
		root.classList.remove('is-intro');
		intro.remove();
	};
	const pace = late ? null : introPace(performance.now() / 1000);
	if (!root.classList.contains('is-intro') || pace === null) {
		off();
		return Promise.resolve();
	}
	try {
		sessionStorage.setItem(INTRO_SEEN, '1');
	} catch {
		// Storage blocked: the inline script never opts in then, so there is nothing to remember.
	}
	const count = intro.querySelector<HTMLElement>('[data-intro-count]');
	const line = intro.querySelector('.intro-line');
	const mark = intro.querySelector('.intro-mark');
	const from = Number(count?.textContent);
	const year = { value: from };
	return new Promise((resolve) => {
		const opening = gsap
			.timeline()
			.to('.intro-line i', { scaleX: 1, duration: 1.3, ease: 'power2.inOut' }, 0)
			.fromTo(count, { yPercent: 30, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }, 0)
			.fromTo(
				'.intro-mark span',
				{ y: 0, yPercent: 115 },
				{ yPercent: 0, duration: 0.8, stagger: 0.08, ease: 'power4.out' },
				0.2,
			);
		if (count && Number.isFinite(from))
			opening.to(
				year,
				{
					value: new Date().getFullYear(),
					duration: 1.2,
					ease: 'power2.inOut',
					onUpdate: () => {
						count.textContent = String(Math.round(year.value));
					},
				},
				0.1,
			);
		opening.timeScale(pace);
		let leaving: gsap.core.Timeline | undefined;
		const leave = (fast: boolean) => {
			if (leaving) {
				if (fast) leaving.timeScale(Math.max(pace, 2.5));
				return;
			}
			opening.progress(1);
			leaving = gsap
				.timeline({
					onComplete: () => {
						SKIPS.forEach((type) => window.removeEventListener(type, skip));
						off();
					},
				})
				.to([mark, count, line], { yPercent: -40, opacity: 0, duration: 0.35, ease: 'power2.in' }, 0)
				.fromTo(
					'.intro-bg',
					{ clipPath: 'inset(0% 0% 0% 0%)' },
					{ clipPath: 'inset(0% 0% 100% 0%)', duration: 0.6, ease: 'power3.inOut' },
					0.1,
				)
				.call(() => resolve(), undefined, 0.3);
			leaving.timeScale(fast ? Math.max(pace, 1.8) : pace);
		};
		const skip = () => leave(true);
		SKIPS.forEach((type) => window.addEventListener(type, skip, { passive: true }));
		opening.eventCallback('onComplete', () => gsap.delayedCall(0.1 / pace, () => leave(false)));
	});
}
