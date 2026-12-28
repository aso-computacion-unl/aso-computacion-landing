// Plays the hero with the scroll: writes on the page what src/lib/isotype/story.ts says. The parts are the flat official
// drawings moved with transforms: no library and no WebGL, so it is the same on a phone.
import { VIEW, type PartId, type Placement } from '../lib/isotype/geometry';
import { framedPhoto, heroAt, type Screen } from '../lib/isotype/story';

const PHOTO = { width: 1600, height: 900 };
// The face the photo opens on, in the photo's own px.
const FACE = { x: 690, y: 372 };

export function initHeroScroll(story: HTMLElement) {
	const one = (selector: string) => story.querySelector<HTMLElement>(selector)!;
	const front = one('.story-front');
	const mark = one('.mark-hero');
	const foot = one('.hero-foot');
	const head = one('.hero h1');
	const title = one('.story-title');
	const photo = one('.story-photo');
	const image = one('.story-photo img');
	const parts = [...mark.querySelectorAll<HTMLElement>('[data-part]')].map((el) => ({
		el,
		id: el.dataset.part as PartId,
	}));
	let screen: Screen;
	let pinned = 1;

	function draw() {
		const frame = heroAt(Math.min(1, Math.max(0, window.scrollY / pinned)), screen);
		const { home } = screen;
		for (const el of [head, foot]) {
			el.style.opacity = String(frame.words);
			el.style.transform = `translateY(${(-50 * (1 - frame.words)).toFixed(1)}px)`;
		}
		foot.style.visibility = frame.words ? '' : 'hidden';
		for (const { el, id } of parts) {
			const at: Placement = id === 'left' || id === 'right' ? frame[id] : frame.prompt;
			el.style.transform = `translate3d(${(at.x - home.x).toFixed(2)}px,${(at.y - home.y).toFixed(2)}px,0) scale(${(at.k / home.k).toFixed(4)})`;
			if (at === frame.prompt) el.style.opacity = String(frame.mark);
		}
		const { open, window: box, round, shift } = frame.photo;
		photo.style.visibility = open > 0 ? 'visible' : 'hidden';
		const edges = [box[1], screen.width - box[2], screen.height - box[3], box[0]];
		photo.style.clipPath = `inset(${edges.map((edge) => `${Math.max(0, edge).toFixed(1)}px`).join(' ')} round ${round.toFixed(1)}px)`;
		image.style.transform = `translate3d(${shift.x.toFixed(1)}px,${shift.y.toFixed(1)}px,0)`;
		title.style.opacity = String(frame.title);
		title.style.transform = `translateY(${(24 * (1 - frame.title)).toFixed(1)}px)`;
	}

	function measure() {
		const { clientWidth: width, clientHeight: height } = front;
		pinned = Math.max(1, story.offsetHeight - height);
		const s = front.getBoundingClientRect();
		const m = mark.getBoundingClientRect();
		const top = title.offsetTop + title.offsetHeight + 12;
		// The picture is laid out where it ends, at that size, and moves from there.
		const box = framedPhoto(width, height, top);
		const [w, h] = [box.right - box.left, box.bottom - box.top];
		Object.assign(image.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${w}px`, height: `${h}px` });
		// Where object-fit leaves the face.
		const cover = Math.max(w / PHOTO.width, h / PHOTO.height);
		const across = parseFloat(getComputedStyle(image).objectPosition);
		screen = {
			width,
			height,
			top,
			home: { x: m.left - s.left, y: m.top - s.top, k: m.width / VIEW.width },
			face: {
				x: box.left + FACE.x * cover + ((w - PHOTO.width * cover) * across) / 100,
				y: box.top + FACE.y * cover,
			},
		};
		draw();
	}

	let asked = false;
	measure();
	window.addEventListener(
		'scroll',
		() => {
			if (asked) return;
			asked = true;
			requestAnimationFrame(() => {
				asked = false;
				draw();
			});
		},
		{ passive: true },
	);
	new ResizeObserver(measure).observe(front);
	void document.fonts.ready.then(measure);
}
