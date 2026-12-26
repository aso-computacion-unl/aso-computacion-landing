// What the page could not know when it was built: the deadlines that passed since, and the live seats (one request, only
// when the page knows the admin's origin). If the seats do not answer, the posters keep what they were built with and
// their button; the admin decides when someone signs up.
import { toLocale } from '../i18n/locales';
import { useTranslations } from '../i18n/ui';
import { inWords, leftWords, openFirst, type Words } from '../lib/registration/posters';
import { registrationClosed } from '../lib/registration/rules';
import { fetchSeats, seatView, type SeatView } from '../lib/registration/seats';
import { closesIn, closesInLabel } from '../lib/registration/tickets';

export function initPosters(wall: HTMLElement) {
	const t = useTranslations(toLocale(document.documentElement.lang));
	const say = (words: Words) => t(words.key, { n: words.n });
	const posters = [...wall.querySelectorAll<HTMLElement>('[data-poster]')];
	const next = document.querySelector<HTMLElement>('[data-next]');
	const part = (poster: HTMLElement, name: string) => poster.querySelector<HTMLElement>(`[data-${name}]`);

	// Nothing left to sign up for: the words take the place of the button.
	function close(poster: HTMLElement, words: string) {
		poster.classList.add('is-done');
		for (const name of ['enroll', 'takes', 'left']) {
			const el = part(poster, name);
			if (el) el.hidden = true;
		}
		const end = part(poster, 'end')!;
		end.textContent = words;
		end.hidden = false;
	}

	function paint(poster: HTMLElement, view: SeatView) {
		const show = (name: string, visible: boolean) => {
			const el = part(poster, name);
			if (el) el.hidden = !visible;
			return el;
		};
		const left = leftWords(view);
		const leftLine = show('left', Boolean(left));
		if (left && leftLine) leftLine.textContent = say(left);
		const joined = inWords(view);
		const inLine = show('in', Boolean(joined));
		if (joined && inLine) {
			inLine.querySelector('b')!.textContent = String(joined.n);
			inLine.querySelector('span')!.textContent = say(joined);
		}
		const bar = show('bar', view.percent !== undefined);
		bar?.querySelector('i')?.style.setProperty('width', `${view.percent ?? 0}%`);
		if (view.state === 'full') close(poster, t('poster.full'));
		else if (view.state === 'closed') close(poster, t('poster.closed'));
	}

	// The one that leads is the nearest you can still go to; the rest keep their order, the finished ones last.
	function order() {
		const sorted = openFirst(posters, (poster) => poster.classList.contains('is-done'));
		if (sorted.every((poster, i) => wall.children[i] === poster)) return;
		wall.append(...sorted);
		sorted.forEach((poster, i) => {
			poster.classList.toggle('is-lead', i === 0);
			poster.dataset.ground = i === 0 ? 'blue' : poster.dataset.ownGround;
		});
		wall.dispatchEvent(new CustomEvent('posters:order'));
	}

	for (const poster of posters) {
		const { deadline } = poster.dataset;
		if (poster.classList.contains('is-done')) continue;
		if (registrationClosed(deadline, Date.now())) {
			close(poster, t('poster.closed'));
			part(poster, 'people')?.remove();
			continue;
		}
		const label = part(poster, 'closes');
		const left = closesIn(deadline, Date.now());
		if (!label || !left) continue;
		const words = closesInLabel(left.days);
		label.textContent = t(words.key, words.vars);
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
