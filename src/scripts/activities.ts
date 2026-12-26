// Actividades: the names become buttons and one activity is open at a time. On a wide screen its photo opens from the
// left bracket, which pushes the right one to the photo's own shape; on a phone it opens under its own name.
import { fold, motion, type Fold } from './fold';
import { held, settle } from './pairs';

interface Done extends Fold {
	image?: HTMLImageElement;
	ready?: true | Promise<void>;
	// How far the photo is uncovered from the left, in px of the stage.
	edge: number;
}
interface Box {
	l: number;
	t: number;
	r: number;
	b: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// Room for the arms above and below the open one, on a phone.
const LANE = 34;

export function initActivities(root: HTMLElement) {
	const section = root.closest('section')!;
	const narrow = window.matchMedia('(max-width: 900px)');
	const stage = document.createElement('div');
	stage.className = 'done-stage';
	// The box the brackets hold.
	const box = document.createElement('div');
	box.className = 'held-box';
	root.append(stage);
	const hold = (held.activities = { el: box, fixed: true, shown: 1 });

	const items = [...root.querySelectorAll<HTMLElement>('[data-done-item]')].map((item): Done => {
		const heading = item.querySelector<HTMLElement>('.done-row')!;
		const panel = item.querySelector<HTMLElement>('.done-panel')!;
		const caption = panel.querySelector('figcaption');
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'done-row';
		button.setAttribute('aria-expanded', 'false');
		button.setAttribute('aria-controls', panel.id);
		if (caption) button.setAttribute('aria-describedby', caption.id);
		button.append(...heading.childNodes);
		heading.className = '';
		heading.append(button);
		panel.hidden = true;
		const image = panel.querySelector<HTMLImageElement>('[data-photo] img') ?? undefined;
		return { item, panel, button, image, edge: Infinity };
	});
	const older = root.querySelector<HTMLElement>('.done-older');
	const frameOf = ({ panel }: Done) => panel.querySelector<HTMLElement>('.done-frame:not([hidden])')!;
	const captionOf = ({ panel }: Done) => panel.querySelector<HTMLElement>('figcaption');

	/* Photos: asked for one screen ahead, shown only when they are ready to paint. */
	function load(done: Done): Promise<void> | undefined {
		if (!done.image || done.ready === true) return undefined;
		if (done.ready) return done.ready;
		const { image, panel } = done;
		image.loading = 'eager';
		done.ready = image
			.decode()
			.catch(() => {
				// The photo cannot be shown: its date takes the place.
				panel.querySelector('[data-photo]')?.remove();
				panel.querySelector<HTMLElement>('[data-date]')!.hidden = false;
				const figure = panel.querySelector('figure')!;
				figure.className = 'is-date';
				figure.removeAttribute('style');
			})
			.then(() => {
				done.ready = true;
			});
		return done.ready;
	}

	let active = items[0];
	let shown: Done | undefined;
	let running: { kill: () => unknown } | undefined;
	// The box now, in px of the stage.
	let current: Box | undefined;
	let layer = 0;

	new IntersectionObserver(
		async ([entry], observer) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			await load(active);
			for (const done of items) if (!older?.contains(done.item)) await load(done);
		},
		{ rootMargin: '100% 0px' },
	).observe(section);

	const place = (l: number, t: number, w: number, h: number) =>
		Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
	const letGo = (done: Done) => {
		done.panel.hidden = true;
		done.panel.removeAttribute('style');
		done.item.style.paddingBlock = '';
		for (const frame of done.panel.querySelectorAll<HTMLElement>('.done-frame')) frame.style.clipPath = '';
	};

	/* Wide screens: what was there stays only on the side the new photo has not reached yet. */
	function open(done: Done, now: boolean) {
		running?.kill();
		const base = stage.getBoundingClientRect();
		const measure = (of: Done): Box => {
			const r = frameOf(of).getBoundingClientRect();
			return { l: r.left - base.left, t: r.top - base.top, r: r.right - base.left, b: r.bottom - base.top };
		};
		done.panel.hidden = false;
		done.panel.style.zIndex = String((layer += 1));
		const to = measure(done);
		const from = current;
		const up = items.filter(({ panel }) => !panel.hidden).map((of) => ({ of, m: measure(of), frame: frameOf(of) }));
		const paint = (c: Box, edge: number) => {
			current = c;
			done.edge = edge;
			for (const { of, m, frame } of up) {
				const left = of === done || edge === Infinity ? c.l : Math.max(c.l, edge);
				const insets = [c.t - m.t, m.r - Math.min(c.r, of.edge), m.b - c.b, left - m.l];
				frame.style.clipPath = `inset(${insets.map((v) => `${Math.max(0, v)}px`).join(' ')})`;
			}
			place(c.l, c.t, c.r - c.l, c.b - c.t);
		};
		const finish = () => {
			paint(to, Infinity);
			for (const { of } of up) if (of !== done) letGo(of);
			const caption = captionOf(done);
			if (caption) caption.style.opacity = '';
			running = undefined;
		};
		const { gsap } = motion;
		if (now || !from || !gsap) {
			finish();
			settle();
			return;
		}
		for (const { of } of up) {
			const caption = captionOf(of);
			if (caption) caption.style.opacity = '0';
		}
		const step = { v: 0 };
		const timeline = gsap.timeline({ onComplete: finish });
		timeline.to(step, {
			v: 1,
			duration: 0.55,
			ease: 'power3.inOut',
			onUpdate() {
				const { v } = step;
				const l = mix(from.l, to.l, v);
				const edge = mix(l, to.r, v);
				const r = Math.max(edge, to.r >= from.r ? from.r : mix(from.r, to.r, v));
				paint({ l, t: mix(from.t, to.t, v), b: mix(from.b, to.b, v), r }, edge);
			},
		});
		const caption = captionOf(done);
		if (caption) timeline.to(caption, { opacity: 1, duration: 0.18 }, 0.4);
		running = timeline;
		paint(from, from.l);
	}

	/* Phones: it opens under its own name while the previous one closes. */
	function unfold(done: Done, now: boolean) {
		running?.kill();
		done.panel.hidden = false;
		done.item.append(box);
		const half = done.panel.style.height;
		const others = items.filter((other) => other !== done && !other.panel.hidden);
		running = fold(done, others, {
			lane: LANE,
			from: half ? parseFloat(half) : shown === done ? undefined : 0,
			now,
			paint: (visible) => {
				hold.shown = visible;
				place(0, done.button.offsetTop, done.item.clientWidth, done.button.offsetHeight + done.panel.offsetHeight);
			},
			done: () => {
				others.forEach(letGo);
				running = undefined;
			},
		});
		if (!running) settle();
	}

	function show(done: Done, now = false) {
		(narrow.matches ? unfold : open)(done, now);
		shown = done;
	}
	async function choose(done: Done, now = false) {
		if (active !== done) active.button.setAttribute('aria-expanded', 'false');
		active = done;
		done.button.setAttribute('aria-expanded', 'true');
		await load(done);
		// Someone may have moved on while it loaded.
		if (active === done && shown !== done) show(done, now);
	}
	const doneOf = (target: EventTarget | null) =>
		items.find(({ button }) => target instanceof Node && button.contains(target));

	let last = '';
	let wait: ReturnType<typeof setTimeout> | undefined;
	// A pointer that only passes over a name does not change the photo.
	root.addEventListener(
		'pointermove',
		(event) => {
			const at = `${event.clientX} ${event.clientY}`;
			if (event.pointerType !== 'mouse' || at === last || narrow.matches) return;
			last = at;
			clearTimeout(wait);
			const done = doneOf(event.target);
			if (done && done !== active) wait = setTimeout(() => void choose(done), 70);
		},
		{ passive: true },
	);
	root.addEventListener('pointerleave', () => clearTimeout(wait));
	const pick = (event: Event) => {
		const done = doneOf(event.target);
		if (!done) return;
		clearTimeout(wait);
		void choose(done);
	};
	root.addEventListener('click', pick);
	root.addEventListener('focusin', (event) => {
		if (!narrow.matches && (event.target as Element).matches(':focus-visible')) pick(event);
	});

	/* The older ones, behind one button. */
	if (older) {
		const { more = '', less = '' } = older.dataset;
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'text-link done-more';
		button.setAttribute('aria-expanded', 'false');
		button.setAttribute('aria-controls', older.id);
		button.textContent = more;
		older.before(button);
		older.hidden = true;
		button.addEventListener('click', () => {
			const opens = button.getAttribute('aria-expanded') !== 'true';
			button.setAttribute('aria-expanded', String(opens));
			button.textContent = opens ? less : more;
			if (!opens && older.contains(active.item)) void choose(items[0], narrow.matches);
			const { gsap } = motion;
			const from = older.hidden ? 0 : older.offsetHeight;
			older.hidden = false;
			older.inert = !opens;
			const finish = () => {
				older.style.height = '';
				older.hidden = !opens;
			};
			if (!gsap) {
				finish();
				settle();
				return;
			}
			gsap.killTweensOf(older);
			gsap.fromTo(
				older,
				{ height: from },
				{
					height: opens ? 'auto' : 0,
					duration: opens ? 0.45 : 0.32,
					ease: opens ? 'power3.out' : 'power3.inOut',
					onComplete: finish,
				},
			);
		});
	}

	/* Which of the two layouts. */
	function arrange() {
		const wide = !narrow.matches;
		running?.kill();
		running = current = undefined;
		root.classList.toggle('is-wide', wide);
		for (const done of items) {
			letGo(done);
			(wide ? stage : done.item).append(done.panel);
		}
		if (wide) stage.append(box);
		hold.shown = 1;
		show(active, true);
	}
	active.button.setAttribute('aria-expanded', 'true');
	root.classList.add('is-ready');
	arrange();
	let width = window.innerWidth;
	let height = window.innerHeight;
	window.addEventListener('resize', () => {
		// The address bar of a phone only changes the height.
		if (window.innerWidth === width && (narrow.matches || window.innerHeight === height)) return;
		width = window.innerWidth;
		height = window.innerHeight;
		arrange();
	});
	void document.fonts.ready.then(() => {
		if (!running) arrange();
	});
}
