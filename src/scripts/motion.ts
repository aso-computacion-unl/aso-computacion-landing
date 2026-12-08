// Scroll choreography (GSAP + ScrollTrigger, Lenis for smooth scroll). Transform and opacity only.
//   - Page: the Nosotros manifesto rises line by line while one word rotates, bento tiles and join reasons rise, the
//     collage rows slide against each other, board cards stagger up; the ribbon's and the hero cursor's CSS loops pause
//     off screen.
//   - Editorial layer (editorial-motion.ts): the hero lines rise while its photo frame opens, headings rise, tickets are
//     dealt in and tear at the perforation, the Actividades track pins and slides on a wide screen, news and the forum
//     window enter, buttons lean toward a fine pointer, and the footer logo turns once as the page ends.
// Everything is visible without JS. The pre-motion state lives behind `html.motion` (set in Layout, removed
// when motion is reduced or this script fails), so reduced motion gets no pinned track and no movement at all.
// Loading: GSAP and ScrollTrigger are fetched after the first paint, once the browser is idle, and never under reduced
// motion; Lenis only where a mouse is the main input (see motion-policy.ts); SplitText (letters and words) rides along in
// the same fetch and is optional: without it the text just shows.

import { initEditorial } from './editorial-motion';
import { planMotion, readMotionEnv, type MotionPlan } from './motion-policy';

const root = document.documentElement;

const q = <T extends Element>(selector: string, scope: ParentNode = document) => scope.querySelector<T>(selector);
const qa = <T extends Element>(selector: string, scope: ParentNode = document) =>
	Array.from(scope.querySelectorAll<T>(selector));

async function init(plan: MotionPlan) {
	const [{ gsap }, { ScrollTrigger }, lenisModule, SplitText] = await Promise.all([
		import('gsap'),
		import('gsap/ScrollTrigger'),
		plan.lenis ? import('lenis') : null,
		import('gsap/SplitText').then(
			(module) => module.SplitText,
			() => null,
		),
	]);
	// Layout.astro reveals the page after three seconds without motion. A start after that still runs every moment, but the
	// hero intro must not hide the revealed headline again (see `late` in editorial-motion.ts).
	const late = !root.classList.contains('motion');
	gsap.registerPlugin(ScrollTrigger);
	if (SplitText) gsap.registerPlugin(SplitText);
	ScrollTrigger.config({ ignoreMobileResize: true });

	if (lenisModule) {
		const lenis = new lenisModule.default({ anchors: { offset: -72 } });
		lenis.on('scroll', ScrollTrigger.update);
		gsap.ticker.add((time) => lenis.raf(time * 1000));
	}
	gsap.ticker.lagSmoothing(0);

	// Fire as soon as the element is past `start`, even if the page loads already scrolled beyond it.
	const reveal = (selector: string, start: string, onEnter: (batch: Element[]) => void) =>
		ScrollTrigger.batch(selector, { start, end: 'max', once: true, onEnter });

	/* ---------- CSS loops (the ribbon's slide, the hero cursor's blink) only run while their block is on screen ---------- */
	for (const block of qa('.hero, .ribbon')) {
		const onScreen = ScrollTrigger.create({
			trigger: block,
			start: 'top bottom',
			end: 'bottom top',
			onToggle: (self) => block.classList.toggle('is-off', !self.isActive),
		});
		block.classList.toggle('is-off', !onScreen.isActive);
	}

	const mm = gsap.matchMedia();
	mm.add(
		{
			full: '(min-width: 768px)',
			phone: '(max-width: 767px)',
		},
		(ctx) => {
			const { full } = ctx.conditions as { full: boolean };

			/* ---------- Nosotros: manifesto rises line by line (scrubbed), the word rotates, tiles rise ---------- */
			const manifesto = q('[data-manifesto]');
			if (manifesto) {
				const lines = qa('[data-m-in]', manifesto);
				gsap.fromTo(
					lines,
					{ yPercent: 105, y: 0 },
					{
						yPercent: 0,
						y: 0,
						ease: 'none',
						stagger: 0.35,
						scrollTrigger: { trigger: manifesto, start: 'top 88%', end: 'center 55%', scrub: true },
					},
				);

				const words = qa('.rotor-word', manifesto);
				if (words.length > 1) {
					gsap.set(words.slice(1), { yPercent: 110, y: 0 });
					const cycle = gsap.timeline({ repeat: -1, paused: true });
					words.forEach((word, i) => {
						const next = words[(i + 1) % words.length];
						cycle
							.to(word, { yPercent: -110, duration: 0.75, ease: 'expo.inOut' }, '+=1.5')
							.fromTo(next, { yPercent: 110 }, { yPercent: 0, duration: 0.75, ease: 'expo.inOut' }, '<');
					});
					ScrollTrigger.create({
						trigger: manifesto,
						start: 'top 95%',
						end: 'bottom 5%',
						onToggle: (self) => (self.isActive ? cycle.play() : cycle.pause()),
					});
				}
			}

			reveal('[data-tile]', 'top 92%', (batch) =>
				gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.14 }),
			);

			// The tile words drift against the scroll; on a phone the travel is halved so they stay inside the column.
			const drift = full ? 36 : 18;
			qa<HTMLElement>('[data-word]').forEach((word) => {
				gsap.fromTo(
					word,
					{ x: drift },
					{
						x: -drift,
						ease: 'none',
						scrollTrigger: { trigger: word, start: 'top bottom', end: 'bottom top', scrub: true },
					},
				);
			});

			/* ---------- Directiva: cards stagger up, large photos drift ---------- */
			reveal('[data-member]', 'top 92%', (batch) =>
				gsap.to(batch, {
					opacity: 1,
					y: 0,
					rotate: 0,
					duration: 0.95,
					ease: 'expo.out',
					stagger: 0.09,
				}),
			);

			if (full) {
				qa<HTMLElement>('.member-lg .portrait img').forEach((img) => {
					gsap.fromTo(
						img,
						{ yPercent: -6, scale: 1.16 },
						{
							yPercent: 6,
							scale: 1.16,
							ease: 'none',
							scrollTrigger: { trigger: img.closest('.member'), start: 'top bottom', end: 'bottom top', scrub: true },
						},
					);
				});
			}

			/* ---------- Join: headline rises, collage rows slide against each other, stickers pop, reasons rise ---------- */
			reveal('[data-j-in]', 'top 92%', (batch) =>
				gsap.to(batch, { yPercent: 0, y: 0, duration: 1, ease: 'expo.out', stagger: 0.12 }),
			);

			qa<HTMLElement>('[data-c-row]').forEach((row) => {
				const toLeft = row.dataset.cRow === 'left';
				const shift = () => Math.min(row.scrollWidth * 0.2, window.innerWidth * 0.35);
				gsap.fromTo(
					row,
					{ x: () => (toLeft ? 0 : -shift()) },
					{
						x: () => (toLeft ? -shift() : 0),
						ease: 'none',
						scrollTrigger: {
							trigger: '[data-collage]',
							start: 'top bottom',
							end: 'bottom top',
							scrub: true,
							invalidateOnRefresh: true,
						},
					},
				);
			});

			reveal('[data-pop]', 'top 92%', (batch) =>
				gsap.to(batch, { scale: 1, duration: 0.7, ease: 'back.out(2.8)', stagger: 0.15 }),
			);

			reveal('[data-reason]', 'top 92%', (batch) =>
				gsap.to(batch, { opacity: 1, y: 0, duration: 0.85, ease: 'expo.out', stagger: 0.12 }),
			);

			/* ---------- Forum: the three steps rise in turn ---------- */
			reveal('[data-step]', 'top 92%', (batch) =>
				gsap.to(batch, { opacity: 1, y: 0, duration: 0.85, ease: 'expo.out', stagger: 0.12 }),
			);
		},
	);

	initEditorial({ gsap, ScrollTrigger, SplitText, plan, reveal, late });

	const refresh = () => ScrollTrigger.refresh();
	window.addEventListener('load', refresh);
	// A ticket that closes (src/scripts/ticket.ts) can change height, which moves everything below it.
	window.addEventListener('aso:relayout', refresh);
	document.fonts?.ready.then(refresh, () => {}); // A font that fails to load keeps the fallback; nothing to redo.
	root.dataset.scrollTriggers = String(ScrollTrigger.getAll().length);
	root.dataset.motionReady = 'true';
}

// After the first paint, when the main thread is idle (a second at most; Safari has no idle callback).
const whenIdle = (run: () => void) =>
	'requestIdleCallback' in window ? window.requestIdleCallback(run, { timeout: 1000 }) : setTimeout(run, 200);

const plan = planMotion(readMotionEnv((query) => window.matchMedia(query)));
if (plan.gsap) {
	whenIdle(() => init(plan).catch(() => root.classList.remove('motion')));
} else {
	root.classList.remove('motion');
}
