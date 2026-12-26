// The motion of the home. Every place a part of the mark can stand is a flat official drawing laid out by the CSS; the
// 3D reads those places and draws over them. From the hero to the sign-ups they are the same four blocks: the story opens
// them, and they close on the leading poster. One loop draws everything, only when something changed.
import { PARTS, VIEW, alongAxes, type PartId, type Placement } from '../lib/isotype/geometry';
import { GONE, LENGTH, between, clamp } from '../lib/isotype/story';
import { motion } from './fold';
import type { Mark } from './mark-scene';
import type { MotionPlan } from './motion-policy';
import { pairs, type PairName } from './pairs';

const root = document.documentElement;
const one = (selector: string, scope: ParentNode = document) => scope.querySelector<HTMLElement>(selector);

const glide = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const NOWHERE: [number, number] = [0, 0];
// The hero keeps the brackets a little open.
const APART: Record<PartId, [number, number]> = {
	left: [-5, -2.5],
	right: [5, 2.5],
	cursor: NOWHERE,
	chevron: NOWHERE,
};
// Where a drawing puts the corner of the official viewBox, and its width in logo units.
const DRAWN = { whole: [0, 0, VIEW.width], left: [1.9, 2.8, 108.9], right: [78.8, 28.1, 105.7] } as const;

interface Span {
	t: number;
	b: number;
}
interface Act {
	mark: Mark;
	draw: (y: number) => void;
	where: () => Span | null;
	// Whether it has an empty slot that blinks, up to where on the page.
	blinks?: () => number;
}

export async function startMotion(plan: MotionPlan, still: () => void) {
	const [{ gsap }, { MarkScene }, { StoryPainter }, lenisModule] = await Promise.all([
		import('gsap'),
		import('./mark-scene'),
		import('./story'),
		plan.lenis ? import('lenis') : null,
		// With a letter: asked for nothing else, it also fetches every file that has the space.
		document.fonts.load('80px "Alfa Slab One"', 'a'),
		document.fonts.load('800 40px "Schibsted Grotesk Variable"', 'a'),
	]);

	const phone = () => window.innerWidth <= 760;
	const canvas = one('#mark') as HTMLCanvasElement;
	const nav = one('[data-site-nav]')!;
	const story = one('.story')!;
	const stage = one('.story-stage')!;
	const signups = one('.signups')!;
	const about = one('.about')!;
	const contact = one('.contact')!;
	const heroMark = one('.mark-hero')!;
	const endMark = one('.mark-end')!;
	const chapters = { forum: one('.forum'), activities: one('.acts') };
	const breathe = () => new Promise<void>((resume) => setTimeout(resume));
	const scene = new MarkScene(canvas, phone() ? { pixelRatio: 1.5, shadow: 1024 } : { pixelRatio: 2, shadow: 2048 });
	await breathe();
	await scene.prepare(breathe);
	const painter = new StoryPainter(stage, one('.story-front')!);

	/* ---------- the marks ---------- */
	const marks = {
		main: scene.mark('dark'),
		forum: scene.mark('light'),
		activities: scene.mark('light'),
		about: scene.mark('dark'),
		end: scene.mark('light'),
	};
	// Every part goes to the graphics card now, both tones of the one that changes too: nothing stalls while scrolling.
	for (const mark of Object.values(marks)) for (const id of PARTS) scene.put(mark[id], { x: 0, y: 0, k: 1 }, 1, 1);
	await scene.warm();
	await breathe();
	scene.dress(marks.main, 'light');
	await scene.warm();
	await breathe();

	/* ---------- measures, in document px ---------- */
	const spanOf = (el: HTMLElement): Span => {
		const { top, height } = el.getBoundingClientRect();
		return { t: top + window.scrollY, b: top + window.scrollY + height };
	};
	const placeOf = (el: Element, drawn: keyof typeof DRAWN = 'whole', base = -window.scrollY): Placement => {
		const r = el.getBoundingClientRect();
		const [x, y, w] = DRAWN[drawn];
		const k = r.width / w;
		return { x: r.left - x * k, y: r.top - base - y * k, k };
	};
	const measure = () => ({
		width: root.clientWidth,
		height: canvas.clientHeight || window.innerHeight,
		// px of scroll while the story is pinned; the sign-up section rises over its last screen.
		pinned: story.offsetHeight - window.innerHeight,
		signups: spanOf(signups),
		about: spanOf(about),
		contact: spanOf(contact),
		forum: chapters.forum && spanOf(chapters.forum),
		activities: chapters.activities && spanOf(chapters.activities),
		hero: placeOf(heroMark, 'whole', stage.getBoundingClientRect().top),
		quote: { left: placeOf(one('.arm-l', about)!, 'left'), right: placeOf(one('.arm-r', about)!, 'right') },
		end: placeOf(endMark),
	});
	let m = measure();
	let dirty = true;
	let seen = '';
	function remeasure() {
		m = measure();
		// The story only depends on the screen, not on what grows further down.
		const screen = `${m.width} ${window.innerHeight}`;
		if (seen !== screen) painter.measure(m.width, window.innerHeight, nav.offsetHeight);
		seen = screen;
		dirty = true;
	}

	/* ---------- the hero's words leave with the scroll ---------- */
	const leave = gsap.timeline({ paused: true });
	leave.to('.hero .line > i', { yPercent: -125, duration: 0.17, stagger: 0.02, ease: 'power2.in' }, 0.02);
	leave.to('.hero-foot', { y: -40, autoAlpha: 0, duration: 0.15, ease: 'power1.in' }, 0.02);

	/* ---------- the parts ---------- */
	const look = { x: 0, y: 0, toX: 0, toY: 0 };
	// How visible the empty slot of `_` is: it blinks slowly, never to nothing.
	let slot = 1;
	const put = (mark: Mark, id: PartId, at: Placement, dy: number, [ox, oy] = NOWHERE, lift = 1, empty = 0) =>
		scene.put(mark[id], { x: at.x + ox * at.k, y: at.y + dy + oy * at.k, k: at.k }, lift, empty);
	const screens = (y: number) => (y / m.pinned) * LENGTH;

	// Hero and story: the mark goes to the centre along its axes; from there the content decides where the brackets are.
	function hero(y: number) {
		const u = screens(y);
		const t = glide(between(u, 0.12, 0.42));
		const frame = painter.at(t ? u : 0);
		const together = 1 - t + (u < 0.1 ? look.x * 0.25 : 0);
		const at = (id: PartId) => (t < 1 ? alongAxes(m.hero, frame[id], t) : frame[id]);
		for (const id of ['left', 'right', 'chevron'] as const) {
			const apart: [number, number] = [APART[id][0] * together, APART[id][1] * together];
			put(marks.main, id, at(id), 0, apart, t && id === 'chevron' ? frame.chevron.shown : 1);
		}
		put(marks.main, 'cursor', at('cursor'), 0, NOWHERE, 0, slot * (t ? frame.cursor.shown : 1));
	}
	const pairOf = (name: PairName) => pairs.find((pair) => pair.name === name)!;
	// The brackets of the story come back and close on the leading poster as it rises: the left one along its arm, clear
	// of the heading, the right one straight up from below.
	function embrace(y: number) {
		// The photo stays behind while its line leaves.
		if (y < m.signups.t) painter.at(screens(y));
		const pair = pairOf('signups');
		const { left, right } = pair.parts();
		const top = left.y + 79 * left.k;
		const t = glide(between(y, top - window.innerHeight * 0.95, top - window.innerHeight * 0.42));
		const away = (1 - t) * -(left.x / left.k + 135);
		put(marks.main, 'left', left, -y, [away, -away / 2], pair.shown);
		put(marks.main, 'right', right, -y, [0, ((1 - t) * window.innerHeight * 0.8) / right.k], pair.shown);
		for (const id of ['chevron', 'cursor'] as const) put(marks.main, id, left, -y, NOWHERE, 0);
	}
	const holdPair = (name: 'forum' | 'activities') => (y: number) => {
		const pair = pairOf(name);
		const parts = pair.parts();
		for (const id of ['left', 'right'] as const) put(marks[name], id, parts[id], -y, NOWHERE, pair.shown);
	};
	const quote = (y: number) => {
		for (const id of ['left', 'right'] as const) put(marks.about, id, m.quote[id], -y);
	};
	const end = (y: number) => {
		for (const id of ['left', 'right', 'chevron'] as const) put(marks.end, id, m.end, -y);
		put(marks.end, 'cursor', m.end, -y, NOWHERE, 0, slot);
	};
	const main = (y: number) => {
		const later = y > (m.pinned * GONE) / LENGTH;
		scene.dress(marks.main, later ? 'dark' : 'light');
		(later ? embrace : hero)(y);
	};
	const acts: Act[] = [
		{ mark: marks.main, draw: main, where: () => ({ t: 0, b: m.signups.b }), blinks: () => m.signups.t },
		{ mark: marks.forum, draw: holdPair('forum'), where: () => m.forum },
		{ mark: marks.activities, draw: holdPair('activities'), where: () => m.activities },
		{ mark: marks.about, draw: quote, where: () => m.about },
		{ mark: marks.end, draw: end, where: () => m.contact, blinks: () => Infinity },
	];

	/* ---------- the loop ---------- */
	let lastDrawn = '';
	let before = performance.now();
	let painted = false;
	function frame() {
		const now = performance.now();
		const dt = Math.min(0.05, (now - before) / 1000);
		before = now;
		const y = window.scrollY;
		stage.style.clipPath = `inset(0 0 ${Math.max(0, window.innerHeight - Math.max(0, m.signups.t - y))}px 0)`;
		const gone = Math.min(0.3, screens(y));
		if (Math.abs(leave.time() - gone) > 0.0005) leave.time(gone);
		for (const pair of pairs) dirty = pair.follow(dt) || dirty;
		const ease = 1 - Math.exp(-dt * 5);
		look.x += (look.toX - look.x) * ease;
		look.y += (look.toY - look.y) * ease;
		const visible = acts.filter(({ where }) => {
			const span = where();
			return span && span.b > y - 60 && span.t < y + m.height + 60;
		});
		if (visible.some(({ blinks }) => blinks && y < blinks())) {
			const beat = (now / 1000) % 2.6;
			slot = 0.4 + 0.6 * clamp(beat < 1.7 ? beat / 0.25 : 1 - (beat - 1.7) / 0.25);
		}
		const drawing = [y, look.x.toFixed(3), look.y.toFixed(3), slot.toFixed(2)].join();
		if (drawing === lastDrawn && !dirty) return;
		lastDrawn = drawing;
		dirty = false;
		for (const act of acts) {
			if (visible.includes(act)) act.draw(y);
			else scene.hide(act.mark);
		}
		// Nothing on screen and the canvas is already clear.
		if (visible.length === 0 && !painted) return;
		painted = visible.length > 0;
		scene.render(look, [
			[m.signups.t - y, m.signups.b - y],
			[m.about.t - y, m.about.b - y],
		]);
	}

	/* ---------- start ---------- */
	// The 3D takes the place of the flat drawings in one step; the canvas has its real size only once it is shown.
	root.classList.add('has-scene');
	scene.resize();
	remeasure();
	motion.gsap = gsap;
	if (lenisModule) {
		// Lenis reads the page's scroll-padding, so anchors clear the header.
		const lenis = new lenisModule.default({ lerp: 0.12, anchors: true });
		gsap.ticker.add((time: number) => lenis.raf(time * 1000));
	}
	gsap.ticker.lagSmoothing(0);
	const tick = () => {
		if (!document.hidden) frame();
	};
	gsap.ticker.add(tick);
	frame();
	window.addEventListener(
		'pointermove',
		(event) => {
			if (event.pointerType === 'touch') return;
			look.toX = (event.clientX / window.innerWidth) * 2 - 1;
			look.toY = (event.clientY / window.innerHeight) * 2 - 1;
		},
		{ passive: true },
	);
	let width = window.innerWidth;
	let height = window.innerHeight;
	window.addEventListener('resize', () => {
		// The address bar of a phone changes the height all the time: ignore it.
		if (window.innerWidth === width && phone() && Math.abs(window.innerHeight - height) < 140) return;
		width = window.innerWidth;
		height = window.innerHeight;
		scene.resize();
		remeasure();
	});
	new ResizeObserver(remeasure).observe(one('main')!);
	// The browser took the 3D back: the flat page is complete without it.
	canvas.addEventListener('webglcontextlost', () => {
		gsap.ticker.remove(tick);
		root.classList.remove('has-scene');
		still();
	});
	root.dataset.motionReady = 'true';
}
