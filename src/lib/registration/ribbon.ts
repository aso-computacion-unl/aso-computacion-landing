// Items of the notice ribbon under the hero: the next three activities (the nearest one first, each with its date and how
// to get in), each linking to its ticket, then the two ways to keep up, the forum and Instagram. Built from the same
// tickets as the Inscripciones section.
import type { Locale } from '../../i18n/locales';
import { useTranslations } from '../../i18n/ui';
import { ticketAnchor, type Ticket } from './tickets';

export interface RibbonItem {
	text: string;
	href: string;
}

const RIBBON_ACTIVITIES = 3;

// "12 nov"; a month-only activity says just "nov": its date is the first of the month for ordering, not a real day.
const shortDate = (date: string, locale: Locale, monthOnly: boolean): string =>
	new Intl.DateTimeFormat(locale, { ...(monthOnly ? {} : { day: 'numeric' }), month: 'short', timeZone: 'UTC' }).format(
		new Date(date),
	);

// `instagram` is where the Instagram line goes: the Redes section when it renders, otherwise the profile itself.
export function ribbonItems(tickets: readonly Ticket[], locale: Locale, instagram: string): RibbonItem[] {
	const t = useTranslations(locale);
	// A demo activity carries a "demo" tag on its ticket; the band has no room for one, so it never names it.
	const real = tickets.filter(({ entry }) => !entry.demo);
	const activities = real.slice(0, RIBBON_ACTIVITIES).map(({ entry, mode }, index) => {
		const parts = [entry.title, entry.date && shortDate(entry.date, locale, entry.datePrecision === 'month')].filter(
			Boolean,
		);
		const href = `#${ticketAnchor(entry.id)}`;
		if (index === 0) return { text: t('ribbon.next', { item: parts.join(' · ') }), href };
		// "cupos limitados" only when the admin set a capacity; without one nothing is said about seats.
		const access = mode === 'free' ? t('ribbon.free') : entry.registration?.capacity ? t('ribbon.seats') : undefined;
		return { text: [...parts, access].filter(Boolean).join(' · '), href };
	});
	return [...activities, { text: t('ribbon.forum'), href: '#foro' }, { text: t('ribbon.instagram'), href: instagram }];
}

// The ribbon's track holds the set of items and copies of it, and slides one set to the left: the copies that remain
// have to cover the screen, so a short set (few activities, or none) gets more of them, enough text for a 2560px screen.
const RIBBON_MIN_CHARS = 260;

// How many sets the track holds, the reachable one included (none without items).
export function ribbonSets(items: readonly RibbonItem[]): number {
	const chars = items.reduce((total, item) => total + item.text.length, 0);
	if (chars === 0) return 0;
	return 1 + Math.max(1, Math.ceil(RIBBON_MIN_CHARS / chars));
}
