// The editorial layer of the choreography, started by motion.ts once GSAP is loaded: once the intro's curtain opens
// (intro.ts), the hero's lines rise out of their masks while its photo frame opens, section headings rise (word by word,
// or line by line out of their masks), tickets are dealt in and their stubs tear along the perforation while the day's
// digits roll, the Actividades track pins and slides and the Nosotros stage pins and turns its pillars on a wide screen,
// the news, board and ideas photos open, the forum's call slides in over its settling photo while its sign-in and
// threads rise, buttons lean toward a fine pointer, and the letters of the footer's wordmark rise into place exactly as
// the page ends. Transform, opacity and clip paths only. The pre-motion state of everything here lives behind
// `html.motion` in global.css, so a failure on the way (the `motion` class is removed) leaves the page complete, and
// reduced motion never gets this far.

import type { gsap } from 'gsap';
import type { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { SplitText } from 'gsap/SplitText';
import { dealTilt, magnetOffset, stageFits, trackHead, trackScroll, US_PIN_TOP } from './editorial';
import { playIntro } from './intro';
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

// Where the Actividades track and the Nosotros stage pin: a wide screen, tall enough for the pinned track and every link
// on it (shorter, the list stays) and not so tall it would show the whole list anyway. The Nosotros stage's two columns
// start at the same 64rem (`.us-stage` in global.css): keep the two widths together.
const PIN_QUERY = '(min-width: 64rem) and (min-height: 50rem) and (max-height: 87.5rem)';

// What rises in after the hero's headline and photo; its pre-motion state is in global.css.
const HERO_RISE = '.hero .hero-meta > *, .hero .hero-cta, .hero .hero-mini, .hero .hero-cap';

async function heroIntro({ gsap }: EditorialKit, introEnds: Promise<void>) {
	// Only the home has a hero; GSAP warns about every target it does not find on the other pages.
	if (!q('.hero')) return;
	// The headline waits for its font (a second at most), so the lines rise at their final size, and for the intro's
	// curtain to open (src/scripts/intro.ts).
	await Promise.all([
		Promise.race([document.fonts?.ready, new Promise((resolve) => setTimeout(resolve, 900))]),
		introEnds,
	]);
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

// The other section headings rise word by word (not the lined ones).
function headings({ gsap, SplitText }: EditorialKit) {
	if (!SplitText) return;
	qa('main .h2-xl')
		.filter((heading) => !heading.classList.contains('sh-lines'))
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
	// The news photos open from the bottom, the lead story first.
	reveal('.news-fig', 'top 90%', (batch) =>
		gsap.fromTo(
			batch,
			{ clipPath: 'inset(100% 0% 0% 0%)' },
			{ clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.12, ease: 'power3.inOut' },
		),
	);
	// The board's portraits open from the bottom one after another, each settling from a close-up.
	reveal('.board-fig', 'top 85%', (batch) => {
		gsap.fromTo(
			batch,
			{ clipPath: 'inset(100% 0% 0% 0%)' },
			{ clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.09, ease: 'power3.inOut' },
		);
		gsap.fromTo(
			batch.map((figure) => figure.querySelector('img')).filter(Boolean),
			{ scale: 1.2 },
			{ scale: 1, duration: 1.6, stagger: 0.09, ease: 'power3.out' },
		);
	});
	// The ideas photos open from the bottom one after another.
	reveal('.ideas-fig', 'top 85%', (batch) =>
		gsap.fromTo(
			batch,
			{ clipPath: 'inset(100% 0% 0% 0%)' },
			{ clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.08, ease: 'power3.inOut' },
		),
	);
	// The forum's sign-in rises, then its label, categories and links stack in one after another.
	reveal('.forum-in', 'top 92%', (batch) =>
		gsap.fromTo(batch, { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }),
	);
	reveal('.forum-count, .forum-list > li, .forum-more', 'top 92%', (batch) =>
		gsap.fromTo(batch, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.14, ease: 'power3.out' }),
	);
}

// How far (in % of its width) each line of the forum's call starts from its place: alternating sides.
const FORUM_FROM = [-18, 14, -10];

// The forum band: the lines of its call come in from alternating sides as the band scrolls in, and its photo settles
// from a close-up while the band crosses the screen. The band clips them, so nothing scrolls the page sideways. The lines
// keep their full colour all the way (05 also fades them, which would leave the text unreadable on the way in).
function forumBand({ gsap }: EditorialKit) {
	const band = q<HTMLElement>('[data-forum]');
	if (!band) return;
	qa('.forum-sl', band).forEach((line, index) =>
		gsap.fromTo(
			line,
			{ xPercent: FORUM_FROM[index % FORUM_FROM.length] },
			{
				xPercent: 0,
				ease: 'none',
				scrollTrigger: { trigger: band, start: 'top 85%', end: 'center 60%', scrub: true },
			},
		),
	);
	const photo = q('.forum-photo img', band);
	if (photo)
		gsap.fromTo(
			photo,
			{ scale: 1.18 },
			{ scale: 1, ease: 'none', scrollTrigger: { trigger: band, start: 'top bottom', end: 'bottom top', scrub: true } },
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

// The Actividades track on a wide screen with a real viewport (a very tall one keeps the list): the section pins and the
// track slides left; a line draws across, a stop's node fills once the line's head passes it and the counter follows.
// Frames that start off screen open as they come in from the right, and every photo drifts against the track. Focus that
// lands on a link of the track scrolls the page to where that stop shows, so the keyboard reaches every stop.
function activitiesTrack({ gsap }: EditorialKit) {
	const section = q<HTMLElement>('[data-act]');
	const viewport = q<HTMLElement>('[data-act-vp]');
	const trail = q<HTMLElement>('[data-trail]');
	const line = q<HTMLElement>('[data-act-line]');
	if (!section || !viewport || !trail || !line) return;
	const counter = q<HTMLElement>('[data-act-at]', section);
	const items = qa<HTMLElement>('[data-trail-item]', trail);
	gsap.matchMedia().add(PIN_QUERY, () => {
		section.classList.add('is-h');
		const distance = () => Math.max(0, trail.scrollWidth - viewport.clientWidth);
		gsap.set(line, { scaleX: 0.15 });
		let shown = -1;
		const slide = gsap.to(trail, {
			x: () => -distance(),
			ease: 'none',
			scrollTrigger: {
				trigger: section,
				start: 'top top',
				end: () => `+=${Math.round(distance() + window.innerHeight * 0.4)}`,
				pin: true,
				scrub: 0.6,
				invalidateOnRefresh: true,
				// The pin adds room below it: it measures before the triggers further down the page.
				refreshPriority: 1,
			},
			// The tween renders once while it is being created, before `slide` is assigned: its progress comes from `this`.
			onUpdate(this: gsap.core.Tween) {
				const head = trackHead(this.progress(), distance(), viewport.clientWidth);
				gsap.set(line, { scaleX: head.scale });
				let reached = 0;
				items.forEach((item, index) => {
					const on = item.offsetLeft <= head.x;
					item.classList.toggle('on', on);
					if (on) reached = index;
				});
				if (counter && reached !== shown) {
					shown = reached;
					counter.textContent = String(reached + 1).padStart(2, '0');
				}
			},
		});
		qa<HTMLElement>('.trail-fig', trail).forEach((frame) => {
			const stop = frame.parentElement as HTMLElement;
			if (stop.offsetLeft > viewport.clientWidth * 0.7)
				gsap.fromTo(
					frame,
					{ clipPath: 'inset(0% 0% 0% 100%)' },
					{
						clipPath: 'inset(0% 0% 0% 0%)',
						ease: 'none',
						scrollTrigger: {
							trigger: frame,
							containerAnimation: slide,
							start: 'left 100%',
							end: 'left 70%',
							scrub: true,
						},
					},
				);
			const img = q('img', frame);
			if (img)
				gsap.fromTo(
					img,
					{ xPercent: 0 },
					{
						xPercent: -13,
						ease: 'none',
						scrollTrigger: {
							trigger: frame,
							containerAnimation: slide,
							start: 'left right',
							end: 'right left',
							scrub: true,
						},
					},
				);
		});
		const reach = (event: FocusEvent) => {
			const stop = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-trail-item]') : null;
			const pin = slide.scrollTrigger;
			if (!stop || !pin) return;
			// The browser may have scrolled the clipped viewport to show the link; the slide is what moves the track.
			viewport.scrollLeft = 0;
			const top = trackScroll(stop.offsetLeft, distance(), viewport.clientWidth, pin.start, pin.end);
			window.scrollTo({ top, behavior: 'instant' });
		};
		trail.addEventListener('focusin', reach);
		return () => {
			trail.removeEventListener('focusin', reach);
			section.classList.remove('is-h');
			items.forEach((item) => item.classList.remove('on'));
			if (counter) counter.textContent = '01';
		};
	});
}

// The Nosotros stage on a wide screen with a real viewport (the same as the Actividades track): it pins and the pillars
// take turns, one at a time. The lines of the one leaving rise out of their masks while the next one's rise in, its label
// and text fade, the framed photo crossfades and a bar with a counter follows. Nothing in the stage takes focus, so the
// keyboard has nothing to reach; all the pillars stay in the page for assistive technology.
// It only pins when the copy fits below the pin line (`stageFits`): a long pillar from the admin keeps the static layout,
// where the page scrolls through every line. The fit is measured again after every ScrollTrigger refresh (a resize, a
// zoom, the fonts arriving), and the stage pins or unpins when the answer changes.
function usStage({ gsap, ScrollTrigger }: EditorialKit) {
	const section = q<HTMLElement>('[data-us]');
	const stage = q<HTMLElement>('[data-us-stage]', section ?? document);
	const items = qa<HTMLElement>('[data-us-item]', stage ?? document);
	const copy = q<HTMLElement>('.us-copy', stage ?? document);
	if (!section || !stage || !copy || items.length < 2) return;
	const pics = qa<HTMLElement>('.us-pic', stage);
	const bar = q<HTMLElement>('[data-us-bar]', stage);
	const counter = q<HTMLElement>('[data-us-at]', stage);
	const lines = (item: HTMLElement) => qa('.us-ln > span', item);
	const quiet = (item: HTMLElement) => qa('.us-no, .us-text', item);
	const pin = () => {
		section.classList.add('is-pin');
		items.forEach((item, index) => {
			if (!index) return;
			gsap.set(lines(item), { yPercent: 115 });
			gsap.set(quiet(item), { opacity: 0 });
		});
		pics.forEach((pic, index) => gsap.set(pic, { opacity: index ? 0 : 1 }));
		let shown = 0;
		const story = gsap.timeline({
			defaults: { ease: 'power2.inOut' },
			scrollTrigger: {
				trigger: stage,
				start: `top ${US_PIN_TOP * 100}%`,
				end: `+=${(items.length - 1) * 110}%`,
				pin: true,
				scrub: 0.6,
				// The pin adds room below it: it measures before the triggers further down the page.
				refreshPriority: 1,
				onUpdate: (self) => {
					if (bar) gsap.set(bar, { scaleX: self.progress });
					const at = Math.min(items.length - 1, Math.floor(self.progress * items.length));
					if (counter && at !== shown) {
						shown = at;
						counter.textContent = String(at + 1).padStart(2, '0');
					}
				},
			},
		});
		story.to({}, { duration: 0.6 });
		items.slice(1).forEach((next, offset) => {
			const leaving = items[offset];
			const label = `s${offset + 1}`;
			story
				.addLabel(label)
				// Up past the room the mask keeps above the line for the accents, so no edge of the old line shows.
				.to(lines(leaving), { yPercent: -140, duration: 0.5, stagger: 0.05 }, label)
				.to(quiet(leaving), { opacity: 0, duration: 0.3 }, label)
				.to(pics[offset], { opacity: 0, duration: 0.6 }, label)
				.fromTo(pics[offset + 1], { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1, duration: 0.7 }, label)
				.to(lines(next), { yPercent: 0, duration: 0.6, stagger: 0.06 }, `${label}+=.25`)
				.to(quiet(next), { opacity: 1, duration: 0.4 }, `${label}+=.45`)
				.to({}, { duration: 0.6 });
		});
		return () => {
			section.classList.remove('is-pin');
			if (counter) counter.textContent = '01';
		};
	};
	gsap.matchMedia().add(PIN_QUERY, () => {
		let pinned: gsap.Context | null = null;
		// The copy's height in the pinned layout, pinned or not.
		const fits = () => {
			const was = section.classList.contains('is-pin');
			section.classList.add('is-pin');
			const fit = stageFits(copy.offsetHeight, window.innerHeight);
			section.classList.toggle('is-pin', was);
			return fit;
		};
		const unpin = () => {
			if (pinned && !pinned.isReverted) pinned.revert();
			pinned = null;
		};
		// True when the stage pinned or unpinned.
		const sync = () => {
			if (fits() === Boolean(pinned)) return false;
			if (pinned) unpin();
			else pinned = gsap.context(pin);
			return true;
		};
		sync();
		const recheck = () => {
			if (sync()) ScrollTrigger.refresh();
		};
		ScrollTrigger.addEventListener('refresh', recheck);
		return () => {
			ScrollTrigger.removeEventListener('refresh', recheck);
			unpin();
		};
	});
}

// The footer's wordmark: its letters rise out of the clipped line one after another as it scrolls in, all in place
// exactly when the page ends (the trigger ends at the wordmark's bottom meeting the window's bottom).
function footer({ gsap }: EditorialKit) {
	const mark = q('[data-foot-word]');
	if (!mark) return;
	gsap.fromTo(
		qa('.foot-ch', mark),
		{ yPercent: 100 },
		{
			yPercent: 0,
			ease: 'none',
			stagger: 0.04,
			scrollTrigger: { trigger: mark, start: 'top bottom', end: 'bottom bottom', scrub: true },
		},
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
	const buttonOf = (event: Event) => (event.target instanceof Element ? event.target.closest('.ink-btn') : null);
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
	// The intro's curtain, then the hero's entrance. If either fails halfway, the page falls back to its complete static
	// state, as when motion itself fails.
	const introEnds = playIntro(kit.gsap, kit.late);
	if (!kit.late) void heroIntro(kit, introEnds).catch(() => document.documentElement.classList.remove('motion'));
	lineHeadings(kit);
	headings(kit);
	entrances(kit);
	tickets(kit);
	activitiesTrack(kit);
	usStage(kit);
	forumBand(kit);
	footer(kit);
	if (kit.plan.magnetic) magnets(kit);
}
