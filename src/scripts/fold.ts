// One of a list opens while the others close, and its button stays where the finger is; if it would open below the
// screen, the page brings it up. Without GSAP (reduced motion, or not loaded yet) it is instantaneous.
import type { gsap as Gsap } from 'gsap';

// Filled by home-motion.ts once GSAP is there.
export const motion: { gsap?: typeof Gsap } = {};

export interface Fold {
	item: HTMLElement;
	panel: HTMLElement;
	button: HTMLElement;
}

interface Options {
	// Room over and under the open one, for the arms of the brackets, in px.
	lane: number;
	// The height it opens from; its whole height when left out.
	from?: number;
	// At once and without moving the page (the first one, a new layout).
	now?: boolean;
	// Called on every frame with how much of the brackets is out.
	paint: (shown: number) => void;
	done?: () => void;
}

export function fold({ item, panel, button }: Fold, others: readonly Fold[], options: Options) {
	const { lane, from, now, paint, done } = options;
	panel.style.height = '';
	const whole = panel.offsetHeight;
	panel.style.height = `${from ?? whole}px`;
	const { top, height } = button.getBoundingClientRect();
	const header = document.querySelector<HTMLElement>('[data-site-nav]')?.offsetHeight ?? 0;
	const up = Math.max(0, Math.min(top + height + whole + lane - window.innerHeight, top - header - lane));
	const finish = () => {
		for (const other of others) {
			other.panel.style.height = other.item.style.paddingBlock = '';
			other.panel.hidden = true;
		}
		item.style.paddingBlock = `${lane}px`;
		panel.style.height = '';
		paint(1);
		done?.();
	};
	const { gsap } = motion;
	if (now || !gsap) {
		finish();
		if (!now) window.scrollBy(0, button.getBoundingClientRect().top - top + up);
		return undefined;
	}
	const raised = { v: 0 };
	let y = top + window.scrollY;
	const follow = () => {
		const at = button.getBoundingClientRect().top + window.scrollY + raised.v * up;
		if (Math.abs(at - y) >= 1) {
			window.scrollTo(0, window.scrollY + at - y);
			y = at;
		}
		// The pair comes out once its lane is free.
		const room = (parseFloat(item.style.paddingBlockStart || '0') / lane - 0.96) * 25;
		paint(Math.max(0, Math.min(1, (panel.offsetHeight - 30) / 110, room)));
	};
	const ease = { duration: 0.46, ease: 'power3.out' };
	const timeline = gsap.timeline({
		onUpdate: follow,
		onComplete() {
			finish();
			follow();
		},
	});
	if (others.length > 0) {
		const panels = others.map((other) => other.panel);
		const items = others.map((other) => other.item);
		timeline.to(panels, { height: 0, ...ease }, 0).to(items, { paddingBlock: 0, ...ease }, 0);
	}
	timeline
		.to(item, { paddingBlock: lane, duration: 0.18, ease: 'power3.out' }, 0)
		.to(panel, { height: whole, ...ease }, 0)
		.to(raised, { v: 1, ...ease }, 0);
	return timeline;
}
