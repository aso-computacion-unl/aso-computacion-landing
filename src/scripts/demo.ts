// The phone demos, played with the scroll. The CSS (home.css) draws the result, the end of each demo; here every part
// gets a paused animation over the same time, and the scroll says which moment of it is shown. So it goes forwards and
// backwards, and without this script (or under reduced motion) the result simply stands there.
type Stop = [at: number, style: Keyframe];

// The moments of the steps 2 and 3, of 1.
const STEPS = [0.3, 0.61];

const tap = (from: number): Stop[] => [
	[from, { opacity: 0, transform: 'translate(-50%, -50%) scale(1.8)' }],
	[from + 0.05, { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }],
	[from + 0.08, { opacity: 1, transform: 'translate(-50%, -50%) scale(0.75)' }],
	[from + 0.13, { opacity: 0, transform: 'translate(-50%, -50%) scale(1.5)' }],
];
const fade = (from: number, to: number, start: number): Stop[] => [
	[from, { opacity: start }],
	[to, { opacity: 1 - start }],
];

const SCENES: Record<string, Stop[]> = {
	// Sign-ups: Google, the account, one tap, the seat.
	'.is-google': fade(0.3, 0.36, 1),
	'.is-google .ph-tap': tap(0.12),
	'.ph-sheet': [
		[0.22, { transform: 'translateY(102%)' }],
		[0.34, { transform: 'translateY(0)' }],
		[0.54, { transform: 'translateY(0)' }],
		[0.64, { transform: 'translateY(102%)' }],
	],
	'.ph-sheet .ph-tap': tap(0.4),
	'.is-enroll': [
		[0.3, { opacity: 0 }],
		[0.36, { opacity: 1 }],
		[0.79, { opacity: 1 }],
		[0.83, { opacity: 0 }],
	],
	'.is-enroll .ph-tap': tap(0.68),
	'.is-ok': fade(0.79, 0.83, 0),
	'.is-you': [
		[0.79, { backgroundColor: '#e3f4fc', color: 'transparent', transform: 'scale(1)' }],
		[0.85, { backgroundColor: '#1b62d1', color: '#fff', transform: 'scale(1.8)' }],
		[0.9, { backgroundColor: '#1b62d1', color: '#fff', transform: 'scale(1.45)' }],
	],
	'.ph-left b:first-child': fade(0.79, 0.83, 1),
	'.ph-left b:last-child': fade(0.79, 0.83, 0),
	// Forum: the answers arrive, the best one is chosen and goes up.
	'.ph-replies li:first-child': [
		[0.32, { opacity: 0, transform: 'translateY(30%)' }],
		[0.41, { opacity: 1, transform: 'translateY(0)' }],
		[0.72, { opacity: 1, transform: 'translateY(0)' }],
		// It steps aside while the other one passes.
		[0.77, { opacity: 0, transform: 'translateY(0)' }],
		[0.8, { opacity: 0, transform: 'translateY(100%)' }],
		[0.88, { opacity: 1, transform: 'translateY(100%)' }],
	],
	'.ph-replies .is-best': [
		[0.43, { opacity: 0, transform: 'translateY(30%)' }],
		[0.52, { opacity: 1, transform: 'translateY(0)' }],
		[0.72, { opacity: 1, transform: 'translateY(0)' }],
		[0.86, { opacity: 1, transform: 'translateY(-100%)' }],
	],
	'.is-best .ph-tap': tap(0.6),
	'.is-best p': [
		[0.69, { backgroundColor: '#e3f4fc' }],
		[0.76, { backgroundColor: '#e6f5ed' }],
	],
	'.is-best b': [
		[0.69, { height: '0', opacity: 0 }],
		[0.76, { height: '1.9em', opacity: 1 }],
	],
};

// The first and the last style hold until the ends.
const keyframes = (stops: Stop[]): Keyframe[] => [
	{ ...stops[0][1], offset: 0 },
	...stops.map(([offset, style]) => ({ ...style, offset })),
	{ ...stops[stops.length - 1][1], offset: 1 },
];

export function initDemo(root: HTMLElement) {
	const parts: Animation[] = [];
	const add = (el: Element, stops: Stop[]) => {
		const part = el.animate(keyframes(stops), { duration: 1000, fill: 'both' });
		part.pause();
		parts.push(part);
	};
	for (const [selector, stops] of Object.entries(SCENES))
		root.querySelectorAll(selector).forEach((el) => add(el, stops));
	// The question, a word at a time.
	const words = [...root.querySelectorAll('.ph-typed span')];
	words.forEach((word, i) => {
		const at = 0.1 + (i * 0.16) / words.length;
		add(word, fade(at, at + 0.03, 0));
	});

	const steps = [...root.querySelectorAll('.demo-steps li')];
	// On a phone only the demo is pinned, inside its own track; on a wide screen the whole section is.
	const track = root.querySelector<HTMLElement>('.demo-track')!;
	const draw = () => {
		const box = (track.offsetHeight ? track : root).getBoundingClientRect();
		// It starts a little before it is pinned, so it is never still while it comes in, and ends a little before it goes.
		const lead = window.innerHeight * 0.25;
		const u = Math.min(1, Math.max(0, (lead - box.top) / (box.height - window.innerHeight + lead * 0.6)));
		for (const part of parts) part.currentTime = u * 1000;
		const step = STEPS.filter((at) => u >= at).length;
		steps.forEach((el, i) => el.classList.toggle('is-on', i === step));
	};
	let asked = false;
	const ask = () => {
		if (asked) return;
		asked = true;
		requestAnimationFrame(() => {
			asked = false;
			draw();
		});
	};
	draw();
	window.addEventListener('scroll', ask, { passive: true });
	window.addEventListener('resize', ask);
}
