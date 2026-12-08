import { toLocale } from '../i18n/locales';
import { typeLabel, useTranslations } from '../i18n/ui';
import './idle-motion';

// The page's language (<html lang>, set by Layout.astro) decides the words these scripts write.
const locale = toLocale(document.documentElement.lang);
const t = useTranslations(locale);

// Small interactions that work with or without motion: activity filters and board cards on touch.
// Every one of them has a complete static fallback in the HTML.

// Filters: dim the stops of the Actividades track that do not match. Stops without a type are never dimmed.
const filters = document.querySelector<HTMLElement>('[data-filters]');
const timeline = document.querySelector<HTMLElement>('[data-timeline]');
if (filters && timeline) {
	const buttons = Array.from(filters.querySelectorAll<HTMLButtonElement>('[data-filter]'));
	const status = filters.querySelector<HTMLElement>('[data-filter-status]');
	const typed = Array.from(timeline.querySelectorAll<HTMLElement>('[data-type]'));
	filters.addEventListener('click', (event) => {
		const button = (event.target as Element).closest<HTMLButtonElement>('[data-filter]');
		if (!button) return;
		const type = button.dataset.filter ?? 'all';
		buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
		let shown = 0;
		typed.forEach((item) => {
			const match = type === 'all' || item.dataset.type === type;
			item.classList.toggle('is-dim', !match);
			if (match) shown += 1;
		});
		if (status)
			status.textContent =
				type === 'all' ? '' : t('filters.status', { type: typeLabel(locale, type), shown, total: typed.length });
	});
}

// Board cards: hover and keyboard focus are pure CSS; a tap toggles the "git show" panel on touch screens.
const members = Array.from(document.querySelectorAll<HTMLElement>('[data-member]'));
const touchOnly = window.matchMedia('(hover: none)');
members.forEach((member) => {
	member.addEventListener('click', () => {
		if (!touchOnly.matches) return;
		const open = !member.classList.contains('is-open');
		members.forEach((item) => item.classList.remove('is-open'));
		member.classList.toggle('is-open', open);
	});
	member.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') member.classList.remove('is-open');
	});
});

// The moment from the degree (hacking) loads only on a page that has one.
if (document.querySelector('[data-decrypt]')) void import('./moments');
