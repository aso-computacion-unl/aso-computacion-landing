// Foro: the three sentences become buttons; one exchange is open at a time and the brackets hold it.
import { fold, type Fold } from './fold';
import { held, settle } from './pairs';

interface Voice extends Fold {
	block: HTMLElement;
}

export function initVoices(list: HTMLElement) {
	const arm = list.parentElement!.querySelector('[data-pair] .arm-l')!;
	const lane = () => Math.round(82 * (arm.getBoundingClientRect().width / 108.9));
	const voices = [...list.querySelectorAll<HTMLElement>(':scope > li')].map((item): Voice => {
		const heading = item.querySelector<HTMLElement>('.voice-say')!;
		const panel = item.querySelector<HTMLElement>('.voice-open')!;
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'voice-say';
		button.setAttribute('aria-expanded', 'false');
		button.setAttribute('aria-controls', panel.id);
		button.append(...heading.childNodes);
		heading.append(button);
		panel.hidden = true;
		return { item, panel, button, block: item.querySelector<HTMLElement>('.voice')! };
	});
	let open: Voice | undefined;
	let running: ReturnType<typeof fold>;

	function show(voice: Voice, now = false) {
		if (open === voice) return;
		const others = voices.filter((other) => other !== voice && !other.panel.hidden);
		const from = voice.panel.hidden ? 0 : voice.panel.offsetHeight;
		running?.kill();
		open?.button.setAttribute('aria-expanded', 'false');
		open = voice;
		voice.button.setAttribute('aria-expanded', 'true');
		voice.panel.hidden = false;
		const hold = (held.forum = { el: voice.block, shown: 1, cut: true });
		// The exchange pushes the brackets open: they come out with it.
		running = fold(voice, others, {
			lane: lane(),
			from: now ? undefined : from,
			now,
			paint: (shown) => (hold.shown = shown),
			done: () => (running = undefined),
		});
		if (!running) settle();
	}
	for (const voice of voices) voice.button.addEventListener('click', () => show(voice));
	if (voices[0]) show(voices[0], true);
	// The lane follows the size of the arms.
	window.addEventListener('resize', () => {
		if (!running && open) open.item.style.paddingBlock = `${lane()}px`;
	});
}
