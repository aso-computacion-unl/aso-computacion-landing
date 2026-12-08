// The editorial layer of the choreography, started by motion.ts once GSAP is loaded: the hero's lines rise out of their
// masks while its photo frame opens, section headings rise (word by word, or line by line out of their masks), tickets
// are dealt in and their stubs tear along the perforation while the day's digits roll, news and the forum window enter, buttons lean toward a fine pointer, and the footer logo makes
// one full turn that ends exactly at the bottom of the page. Transform, opacity and clip paths only.
// The pre-motion state of everything here lives behind `html.motion` in global.css, so a failure on the way (the
// `motion` class is removed) leaves the page complete, and reduced motion never gets this far.

import type { gsap } from 'gsap';
import type { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { SplitText } from 'gsap/SplitText';
import { dealTilt, magnetOffset } from './editorial';
import type { MotionPlan } from './motion-policy';

export interface EditorialKit {
	gsap: typeof gsap;
	ScrollTrigger: typeof ScrollTrigger;
	// Null when the SplitText chunk did not load: the text then simply shows, without the word and letter motion.
	SplitText: typeof SplitText | null;
	plan: MotionPlan;
	// Runs `onEnter` once for the elements matching `selector` as they pass `start` (see motion.ts).
	reveal: (selector: string, start: string, onEnter: (batch: Element[]) => void) => void;
	// True when the page was already revealed before motion started (it loaded slowly): the hero intro is skipped so the
	// headline, photo and actions are not hidden again; everything else runs as usual.
	late: boolean;
}

const q = <T extends Element>(selector: string, scope: ParentNode = document) => scope.querySelector<T>(selector);
const qa = <T extends Element>(selector: string, scope: ParentNode = document) =>
	Array.from(scope.querySelectorAll<T>(selector));

// Letters and words rise out of a clip; the CSS gives those clips room for descenders (`.split-char-mask`, `.split-word-mask`).
const RISE = 135;

// How many digits roll past before a ticket's day digit lands on its own.
const ROLL = 6;

// What rises in after the hero's headline and photo; its pre-motion state is in global.css.
const HERO_RISE = '.hero .hero-meta > *, .hero .hero-cta, .hero .hero-mini, .hero .hero-cap';

async function heroIntro({ gsap }: EditorialKit) {
	// The headline waits for its font (a second at most), so the lines rise at their final size.
	await Promise.race([document.fonts?.ready, new Promise((resolve) => setTimeout(resolve, 900))]);
	// The lines rise out of their masks, the photo frame opens from the bottom while the image settles from a close-up,
	// then the meta, the actions, the mini ticket and the caption rise in.
	const lines = qa('.hero .hero-line > span');
	gsap.set(lines, { visibility: 'visible', yPercent: 115 });
	gsap.set('.hero .hero-frame', { visibility: 'visible', clipPath: 'inset(100% 0% 0% 0%)' });
	gsap
		.timeline({ defaults: { ease: 'power4.out' } })
		.to(lines, { yPercent: 0, duration: 1.1, stagger: 0.12 }, 0)
		.to('.hero .hero-frame', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0.25)
		.fromTo('.hero .hero-frame img', { scale: 1.25 }, { scale: 1, duration: 1.8, ease: 'power3.out' }, 0.25)
		.fromTo(
			HERO_RISE,
			{ y: 24, opacity: 0 },
			{ y: 0, opacity: 1, duration: 0.8, stagger: 0.07, ease: 'power3.out' },
			0.45,
		);
}

// Section headings set as masked lines (SectionHead's `.sh-lines`): each line rises out of its mask as it comes into view.
function lineHeadings({ gsap }: EditorialKit) {
	qa('main .sh-lines').forEach((heading) =>
		gsap.from(qa('.sh-line > span', heading), {
			yPercent: 115,
			duration: 1,
			stagger: 0.1,
			ease: 'power4.out',
			scrollTrigger: { trigger: heading, start: 'top 88%', once: true },
		}),
	);
}

// The other section headings rise word by word (not the lined ones, nor the Actividades opener, which has its own moment,
// nor the Novedades title, which decrypts).
function headings({ gsap, SplitText }: EditorialKit) {
	if (!SplitText) return;
	qa('main .h2-xl')
		.filter(
			(heading) =>
				heading.id !== 'actividades-title' && !heading.classList.contains('sh-lines') && !q('[data-decrypt]', heading),
		)
		.forEach((heading) => {
			const split = SplitText.create(heading, { type: 'words', mask: 'words', wordsClass: 'split-word' });
			gsap.from(split.words, {
				yPercent: RISE,
				duration: 1.1,
				stagger: 0.07,
				ease: 'expo.out',
				scrollTrigger: { trigger: heading, start: 'top 88%', once: true },
			});
		});
}

function entrances({ gsap, reveal }: EditorialKit) {
	reveal('.tk-item', 'top 90%', (batch) =>
		gsap.fromTo(
			batch,
			{ y: 90, rotate: (index: number) => dealTilt(index), opacity: 0 },
			{ y: 0, rotate: 0, opacity: 1, duration: 1.1, stagger: 0.12, ease: 'expo.out' },
		),
	);
	reveal('.news-list > li', 'top 92%', (batch) =>
		gsap.fromTo(batch, { x: -60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.9, stagger: 0.1, ease: 'expo.out' }),
	);
	reveal('.forum-app', 'top 85%', (batch) =>
		gsap.fromTo(
			batch,
			{ y: 80, rotate: -1.5, opacity: 0 },
			{ y: 0, rotate: 0, opacity: 1, duration: 1.2, ease: 'expo.out' },
		),
	);
}

// A ticket's stub tears along the perforation while the ticket scrolls in (sideways on a wide screen, down where the stub
// sits under the body), and the day's digits roll up to their value once. The numeral is decoration (aria-hidden): the
// body says the date.
function tickets({ gsap }: EditorialKit) {
	const wide = () => window.matchMedia('(min-width: 64.0625rem)').matches;
	qa<HTMLElement>('.tk-item').forEach((item) => {
		const stub = q('[data-tk-stub]', item);
		if (stub)
			gsap.fromTo(
				stub,
				{ x: 0, y: 0, rotation: 0 },
				{
					x: () => (wide() ? 16 : 0),
					y: () => (wide() ? 4 : 14),
					rotation: () => (wide() ? 3 : -2.5),
					ease: 'none',
					scrollTrigger: { trigger: item, start: 'top 80%', end: 'center 45%', scrub: 0.6, invalidateOnRefresh: true },
				},
			);
		const day = q<HTMLElement>('[data-roll]', item);
		const digits = day?.textContent?.trim() ?? '';
		if (!day || !/^\d+$/.test(digits)) return;
		// Each digit is a strip of the six digits before it and itself, which slides up to show the last one.
		day.textContent = '';
		const strips = [...digits].map((digit) => {
			const slot = document.createElement('span');
			const strip = document.createElement('span');
			slot.className = 'tk-roll';
			for (let back = ROLL; back >= 0; back -= 1) {
				const cell = document.createElement('span');
				cell.textContent = String((Number(digit) - back + 10) % 10);
				strip.append(cell);
			}
			slot.append(strip);
			day.append(slot);
			return strip;
		});
		gsap.fromTo(
			strips,
			{ yPercent: 0 },
			{
				yPercent: (-100 * ROLL) / (ROLL + 1),
				duration: 1.4,
				stagger: 0.18,
				ease: 'power3.inOut',
				scrollTrigger: { trigger: item, start: 'top 82%', once: true },
			},
		);
	});
}

// The footer logo turns once as the footer scrolls in and finishes upright exactly when the page ends (the trigger ends at
// the footer's bottom meeting the window's bottom); the wordmark slides in alongside.
function footer({ gsap }: EditorialKit) {
	const brand = q('[data-foot-brand]');
	const trigger = brand?.closest('footer');
	if (!brand || !trigger) return;
	const scrollTrigger = { trigger, start: 'top bottom', end: 'bottom bottom', scrub: true };
	gsap.fromTo('[data-foot-logo]', { rotate: -360, scale: 0.4 }, { rotate: 0, scale: 1, ease: 'none', scrollTrigger });
	gsap.fromTo(
		'[data-foot-word]',
		{ xPercent: 20, opacity: 0 },
		{ xPercent: 0, opacity: 1, ease: 'none', scrollTrigger },
	);
}

// Buttons lean toward a fine pointer. One listener for all of them, so buttons added later (the forum's) lean too.
function magnets({ gsap }: EditorialKit) {
	const pulls = new WeakMap<Element, { x: (value: number) => void; y: (value: number) => void }>();
	const pullOf = (button: Element) => {
		let pull = pulls.get(button);
		if (!pull) {
			const ease = 'elastic.out(1,.45)';
			pull = {
				x: gsap.quickTo(button, 'x', { duration: 0.5, ease }),
				y: gsap.quickTo(button, 'y', { duration: 0.5, ease }),
			};
			pulls.set(button, pull);
		}
		return pull;
	};
	const buttonOf = (event: Event) => (event.target instanceof Element ? event.target.closest('.btn') : null);
	document.addEventListener('pointermove', (event) => {
		const button = buttonOf(event);
		if (!button || event.pointerType === 'touch') return;
		const offset = magnetOffset(button.getBoundingClientRect(), { x: event.clientX, y: event.clientY });
		const pull = pullOf(button);
		pull.x(offset.x);
		pull.y(offset.y);
	});
	document.addEventListener('pointerout', (event) => {
		const button = buttonOf(event);
		if (!button || (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return;
		const pull = pulls.get(button);
		pull?.x(0);
		pull?.y(0);
	});
}

export function initEditorial(kit: EditorialKit) {
	// If the intro fails halfway, the page falls back to its complete static state, as when motion itself fails.
	if (!kit.late) void heroIntro(kit).catch(() => document.documentElement.classList.remove('motion'));
	lineHeadings(kit);
	headings(kit);
	entrances(kit);
	tickets(kit);
	footer(kit);
	if (kit.plan.magnetic) magnets(kit);
}
