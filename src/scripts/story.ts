// Paints the story: measures its words and writes on the page what src/lib/isotype/story.ts says for a scroll position.
import { Story, storyLayout, type StoryFrame } from '../lib/isotype/story';

const PHOTO = { width: 1600, height: 900 };
// The face the photo opens on, in the photo's own px.
const FACE = { x: 690, y: 372 };

export class StoryPainter {
	private readonly inside: HTMLElement;
	private readonly photo: HTMLElement;
	private readonly image: HTMLImageElement;
	private readonly idea: HTMLElement[];
	private readonly replies: HTMLElement[];
	private readonly aso: HTMLElement;
	private readonly date: HTMLElement;
	private readonly activity: HTMLElement;
	private readonly seats: HTMLElement[];
	private readonly lines: HTMLElement;
	private readonly beats: HTMLElement[];
	private readonly example: HTMLElement;
	private readonly caption: HTMLElement;
	private story!: Story;

	constructor(
		private readonly stage: HTMLElement,
		front: HTMLElement,
	) {
		const one = <T extends HTMLElement>(selector: string, scope = stage) => scope.querySelector<T>(selector)!;
		const all = (selector: string, scope = stage) => [...scope.querySelectorAll<HTMLElement>(selector)];
		this.inside = one('.story-in');
		this.photo = one('.story-photo');
		this.image = one<HTMLImageElement>('.story-photo img');
		this.idea = all('.idea span');
		this.replies = all('.replies li');
		this.aso = one('.avatar-aso');
		this.date = one('.story-date');
		this.activity = one('.story-activity');
		this.seats = all('.seats i');
		this.lines = one('.beats', front);
		this.beats = all('.beat i', front);
		this.example = one('.beats .tag', front);
		this.caption = one('.photo-note', front);
	}

	measure(width: number, height: number, header: number) {
		const layout = storyLayout(width, height, header + this.lines.offsetHeight);
		this.stage.classList.toggle('narrow', layout.narrow);
		this.stage.style.setProperty('--q', `${layout.q}px`);
		const size = (el: HTMLElement): [number, number] => [el.offsetWidth, el.offsetHeight];
		// Where each letter ends, so the cursor writes letter by letter.
		const letters = this.idea.map((line) => {
			const text = line.firstChild as Text;
			const range = document.createRange();
			const stops = [0];
			for (let i = 1; i <= text.length; i += 1) {
				range.setStart(text, 0);
				range.setEnd(text, i);
				stops.push(range.getBoundingClientRect().width);
			}
			return { x: line.offsetLeft, stops, width: line.getBoundingClientRect().width };
		});
		// Where object-fit leaves the face.
		const cover = Math.max(width / PHOTO.width, height / PHOTO.height);
		const across = parseFloat(getComputedStyle(this.image).objectPosition);
		this.story = new Story(layout, {
			letters,
			replies: this.replies.map(size),
			date: size(this.date),
			activity: size(this.activity),
			face: { x: FACE.x * cover + ((width - PHOTO.width * cover) * across) / 100, y: FACE.y * cover },
		});
	}

	// The page at `u`; returns where the parts of the mark are.
	at(u: number): StoryFrame {
		const frame = this.story.at(u);
		const { width, height, sheet } = this.story.layout;
		const move = (el: HTMLElement, x: number, y: number, scale = 1) => {
			el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)})`;
		};
		const hiddenShare = (shown: number) => `${((1 - shown) * 100).toFixed(1)}%`;
		this.stage.style.visibility = u > 0.4 ? 'visible' : 'hidden';
		move(this.inside, frame.origin.x, frame.origin.y);
		this.idea.forEach((line, i) => {
			line.style.clipPath = `inset(-10% calc(100% - ${frame.idea[i].toFixed(1)}px) -20% 0)`;
		});
		this.replies.forEach((reply, i) => {
			const { x, y, shown } = frame.replies[i];
			move(reply, x, y);
			(reply.lastElementChild as HTMLElement).style.clipPath = `inset(0 ${hiddenShare(shown)} 0 0)`;
		});
		this.aso.style.opacity = String(frame.aso);
		move(this.date, frame.date.x, frame.date.y, frame.date.scale);
		this.date.style.opacity = frame.date.shown ? '1' : '0';
		move(this.activity, frame.activity.x, frame.activity.y, frame.activity.scale);
		this.activity.style.clipPath = `inset(-5% ${hiddenShare(frame.activity.shown)} -15% 0)`;
		this.seats.forEach((seat, i) => {
			const { x, y, size, shown, round } = frame.seats[i];
			move(seat, x, y, (size / sheet.seat) * shown);
			if (i < 3) seat.style.borderRadius = `${(6 + 44 * round).toFixed(1)}%`;
		});
		const { open, window, shift } = frame.photo;
		this.photo.style.visibility = open > 0 ? 'inherit' : 'hidden';
		const edges = [window[1], width - window[2], height - window[3], window[0]];
		this.photo.style.clipPath =
			open < 1 ? `inset(${edges.map((edge) => `${Math.max(0, edge).toFixed(1)}px`).join(' ')})` : 'none';
		if (open > 0) move(this.image, shift.x, shift.y);
		this.beats.forEach((beat, i) => (beat.style.transform = `translateY(${frame.beats[i].toFixed(1)}%)`));
		this.example.style.opacity = String(frame.example);
		this.caption.style.opacity = String(frame.caption);
		return frame;
	}
}
