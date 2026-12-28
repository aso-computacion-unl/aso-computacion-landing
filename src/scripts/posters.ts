// What the page could not know when it was built: the deadlines that passed since, and the live seats (one request, only
// when the page knows the admin's origin). If the seats do not answer, the posters keep what they were built with and
// their button; the admin decides when someone signs up.
import { toLocale } from '../i18n/locales';
import { useTranslations } from '../i18n/ui';
import { leftWords, openFirst, type Words } from '../lib/registration/posters';
import { registrationClosed } from '../lib/registration/rules';
import { fetchSeats, seatView, type SeatView } from '../lib/registration/seats';

export function initPosters(wall: HTMLElement) {
	const t = useTranslations(toLocale(document.documentElement.lang));
	const say = (words: Words) => t(words.key, { n: words.n });
	const posters = [...wall.querySelectorAll<HTMLElement>('[data-poster]')];
	const next = document.querySelector<HTMLElement>('[data-next]');
	const part = (poster: HTMLElement, name: string) => poster.querySelector<HTMLElement>(`[data-${name}]`);

	// Nothing left to sign up for: the words take the place of the button.
	function close(poster: HTMLElement, words: string) {
		poster.classList.add('is-done');
		for (const name of ['enroll', 'left']) {
			const el = part(poster, name);
			if (el) el.hidden = true;
		}
		const end = part(poster, 'end')!;
		end.textContent = words;
		end.hidden = false;
	}

	function paint(poster: HTMLElement, view: SeatView) {
		const left = leftWords(view);
		const line = part(poster, 'left');
		if (line) line.hidden = !left;
		if (left && line) line.textContent = say(left);
		if (view.state === 'full') close(poster, t('poster.full'));
		else if (view.state === 'closed') close(poster, t('poster.closed'));
	}

	// The ones you can still go to keep their order, the finished ones go last.
	function order() {
		const sorted = openFirst(posters, (poster) => poster.classList.contains('is-done'));
		if (sorted.some((poster, i) => wall.children[i] !== poster)) wall.append(...sorted);
	}

	for (const poster of posters) {
		if (!poster.classList.contains('is-done') && registrationClosed(poster.dataset.deadline, Date.now()))
			close(poster, t('poster.closed'));
	}
	order();

	async function live(url: string) {
		const seats = await fetchSeats(url);
		wall.dataset.seats = seats ? 'live' : 'none';
		if (!seats) return;
		const viewOf = (slug: string | undefined) => {
			const seat = slug ? seats.get(slug) : undefined;
			return seat && seatView(seat);
		};
		for (const poster of posters) {
			const view = viewOf(poster.dataset.poster);
			if (view && !poster.classList.contains('is-done')) paint(poster, view);
		}
		order();
		// The card of the hero says the same.
		const view = viewOf(next?.dataset.next);
		const note = next?.querySelector('[data-next-note]');
		if (!view || !note) return;
		const left = leftWords(view);
		if (view.state === 'full') note.textContent = t('poster.full');
		else if (view.state === 'closed') note.textContent = t('poster.closed');
		else if (left) note.textContent = say(left);
	}
	const url = wall.dataset.seatsUrl;
	if (url) void live(url);
}
