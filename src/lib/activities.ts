// How the activities are said: their dates in words and as big figures, and what already happened, grouped. Pure.
import type { Locale } from '../i18n/locales';
import type { TimelineEntry } from './admin-content/model';

const tag: Record<Locale, string> = { es: 'es-EC', en: 'en-US' };

// The calendar day as the admin wrote it, so it does not move with a time zone.
const format = (date: string, locale: Locale, options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat(tag[locale], { ...options, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const capital = (text: string) => text.replace(/^./, (letter) => letter.toUpperCase());

type Dated = Pick<TimelineEntry, 'date' | 'datePrecision'>;

// "14 de abril de 2026", "Febrero de 2026" when only the month is known; undefined without a date.
export function longDate({ date, datePrecision }: Dated, locale: Locale): string | undefined {
	if (!date) return undefined;
	const day = datePrecision === 'month' ? {} : ({ day: 'numeric' } as const);
	return capital(format(date, locale, { ...day, month: 'long', year: 'numeric' }));
}

// "Viernes"; undefined when the day is not known.
export const weekday = ({ date, datePrecision }: Dated, locale: Locale): string | undefined =>
	date && datePrecision !== 'month' ? capital(format(date, locale, { weekday: 'long' })) : undefined;

// What an activity was, in one sentence: its description, then what it had inside.
export function sentenceOf({ description, branch }: Pick<TimelineEntry, 'description' | 'branch'>): string | undefined {
	const inside = branch?.commits.map((item) => item.title).join(' · ');
	return [description, inside].filter(Boolean).join(' ') || undefined;
}

// Shown at rest; the older ones open by year.
export const RECENT = 5;

export interface Done {
	recent: TimelineEntry[];
	older: { year: string | undefined; entries: TimelineEntry[] }[];
	olderCount: number;
}

// What already happened, newest first as the timeline has it, undated last.
export function doneActivities(timeline: readonly TimelineEntry[]): Done {
	const done = timeline.filter((entry) => entry.kind !== 'upcoming');
	const rest = done.slice(RECENT);
	const years = [...new Set(rest.map((entry) => entry.date?.slice(0, 4)))];
	return {
		recent: done.slice(0, RECENT),
		older: years.map((year) => ({ year, entries: rest.filter((entry) => entry.date?.slice(0, 4) === year) })),
		olderCount: rest.length,
	};
}
