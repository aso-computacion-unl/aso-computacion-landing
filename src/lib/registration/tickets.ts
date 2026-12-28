import type { TimelineEntry } from '../admin-content/model';
import { registrationClosed } from './rules';

// The upcoming activities as Inscripciones shows them: in what order, how each one signs up and how its date is said.
// Pure: Signups.astro renders what this returns.

// unl: the admin's event page, with the student's UNL account. open: the same page, with the open form. free: no
// registration (the calendar link, if any).
export type TicketMode = 'unl' | 'open' | 'free';

export interface Ticket {
	entry: TimelineEntry;
	mode: TicketMode;
}

export const ticketMode = (entry: TimelineEntry): TicketMode => entry.registration?.mode ?? 'free';

// Nearest date first (what is coming up soonest), undated last; ties keep the timeline's order.
const byDate = (a: TimelineEntry, b: TimelineEntry): number => {
	if (a.date === b.date) return 0;
	if (!a.date) return 1;
	if (!b.date) return -1;
	return a.date.localeCompare(b.date);
};

export function chooseTickets(entries: readonly TimelineEntry[]): Ticket[] {
	return entries
		.filter((entry) => entry.kind === 'upcoming')
		.sort(byDate)
		.map((entry): Ticket => ({ entry, mode: ticketMode(entry) }));
}

// The date of a poster: the big numeral and its caption. The stamp is "14 abr 2026"; a month-only one ("abr 2026") has no day, so the month takes the numeral's place.
export interface TicketDate {
	day: string;
	month: string;
	year?: string;
}

export function ticketDate(entry: TimelineEntry): TicketDate | undefined {
	if (!entry.stamp) return undefined;
	const [day, month = '', ...year] = entry.stamp.split(' ');
	return { day, month, ...(year.length > 0 ? { year: year.join(' ') } : {}) };
}

// Whether some upcoming activity still takes sign-ups on the admin, as far as the build knows.
export const openSignups = (entries: readonly TimelineEntry[], now: number): boolean =>
	entries.some(
		({ kind, registration }) =>
			kind === 'upcoming' && registration !== undefined && !registrationClosed(registration.deadline, now),
	);
