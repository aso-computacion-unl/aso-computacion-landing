// The home: what works at once and without a library (the posters' deadlines and seats, the forum's sentences, the
// activities, the header), then the motion (home-motion.ts: GSAP, the 3D mark and, with a mouse, Lenis), fetched after the
// first paint and only when it will be used.
import { initActivities } from './activities';
import { MOTION_QUERIES, planMotion, readMotionEnv } from './motion-policy';
import { initNavGround } from './nav-ground';
import { held, settle } from './pairs';
import { initPosters } from './posters';
import { initVoices } from './voices';

const root = document.documentElement;
const one = (selector: string) => document.querySelector<HTMLElement>(selector);
// Layout.astro stops waiting for this script after a few seconds.
root.dataset.homeReady = 'true';

const wall = one('[data-wall]');
if (wall) {
	const hold = () => (held.signups = { el: wall.querySelector<HTMLElement>('.is-lead')!, shown: 1, cut: true });
	wall.addEventListener('posters:order', hold);
	hold();
	initPosters(wall);
} else {
	const nothing = one('[data-nothing]');
	if (nothing) held.signups = { el: nothing, shown: 1 };
}
const voices = one('[data-voices]');
if (voices) initVoices(voices);
const done = one('[data-done]');
if (done) initActivities(done);
const nav = one('[data-site-nav]');
if (nav) initNavGround(nav);

settle();
const main = one('main')!;
// Until the motion takes over, the brackets are put in place whenever the page changes size.
const watch = new ResizeObserver(settle);
watch.observe(main);

// Back to the still page, keeping what is being read where it is.
function still() {
	if (!root.classList.contains('moves')) return;
	const middle = window.innerHeight / 2;
	const read = [...main.children].findLast((section) => section.getBoundingClientRect().top <= middle);
	const before = read?.getBoundingClientRect().top ?? 0;
	root.classList.remove('moves');
	if (read && read !== main.firstElementChild) window.scrollBy(0, read.getBoundingClientRect().top - before);
	settle();
}

// The browser may have no WebGL, or draw it with the processor: about 3 frames per second, worse than the still page.
// Asked before downloading three.js, which then takes this same context (a canvas only has one).
function hasGraphics() {
	const context = (one('#mark') as HTMLCanvasElement).getContext('webgl2', {
		alpha: true,
		antialias: true,
		powerPreference: 'high-performance',
	});
	if (!context) return false;
	const info = context.getExtension('WEBGL_debug_renderer_info');
	const renderer = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER));
	return !/swiftshader|llvmpipe|softpipe|basic render/i.test(renderer);
}

const plan = planMotion(readMotionEnv((query) => window.matchMedia(query)));
if (plan.moves && root.classList.contains('moves')) {
	const signs = ['scroll', 'pointermove', 'touchstart', 'keydown'];
	let asked = false;
	const load = () => {
		if (asked) return;
		asked = true;
		signs.forEach((sign) => window.removeEventListener(sign, load));
		if (!hasGraphics()) {
			still();
			return;
		}
		import('./home-motion')
			.then(({ startMotion }) => startMotion(plan, still))
			.then(() => watch.disconnect())
			.catch((error: unknown) => {
				console.info('The page stays still:', error);
				still();
			});
	};
	signs.forEach((sign) => window.addEventListener(sign, load, { passive: true }));
	// With the first sign of life, or once the hero has come in (home.css) and the browser has nothing else to do.
	const idle = async () => {
		// The page may finish loading before its first paint, when nothing has started to come in yet.
		await new Promise((painted) => requestAnimationFrame(() => requestAnimationFrame(painted)));
		await Promise.allSettled(
			document
				.getAnimations()
				.filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
				.map((animation) => animation.finished),
		);
		if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 2000 });
		else setTimeout(load, 200);
	};
	if (document.readyState === 'complete') void idle();
	else window.addEventListener('load', () => void idle(), { once: true });
	// Someone who asks for less motion half way gets it.
	window.matchMedia(MOTION_QUERIES.reducedMotion).addEventListener('change', () => window.location.reload());
}
