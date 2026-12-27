import { describe, expect, it } from 'vitest';
import type { TimelineEntry } from '../admin-content/model';
import { chooseTickets, closesIn, closesInLabel, openSignups, ticketDate, ticketMode } from './tickets';

const unl = { mode: 'unl' as const, href: 'https://admin.test/inscripciones/x' };
const open = { mode: 'open' as const, href: 'https://admin.test/inscripciones/x' };
const entry = (id: string, overrides: Partial<TimelineEntry> = {}): TimelineEntry => ({
	id,
	kind: 'upcoming',
	title: id,
	date: '2026-11-10',
	...overrides,
});

describe('ticketMode', () => {
	it('is unl for a UNL registration and open for the open one: the admin hosts both', () => {
		expect(ticketMode(entry('a', { registration: unl }))).toBe('unl');
		expect(ticketMode(entry('b', { registration: open }))).toBe('open');
	});

	it('is free for an upcoming activity with no registration', () => {
		expect(ticketMode(entry('c'))).toBe('free');
	});
});

describe('chooseTickets', () => {
	it('keeps upcoming activities only, nearest date first, undated last', () => {
		const tickets = chooseTickets([
			entry('late', { date: '2026-12-01', registration: unl }),
			entry('past', { kind: 'commit', date: '2026-01-01', registration: unl }),
			entry('undated', { date: undefined }),
			entry('soon', { date: '2026-11-02', registration: open }),
			entry('free', { date: '2026-11-20' }),
		]);
		expect(tickets.map((ticket) => [ticket.entry.id, ticket.mode])).toEqual([
			['soon', 'open'],
			['free', 'free'],
			['late', 'unl'],
			['undated', 'free'],
		]);
	});

	it('is empty when nothing is upcoming', () => {
		expect(chooseTickets([entry('a', { kind: 'merge' }), entry('b', { kind: 'commit' })])).toEqual([]);
	});
});

describe('openSignups', () => {
	const now = Date.parse('2026-11-01T12:00:00Z');

	it('is true only while an upcoming activity still takes sign-ups', () => {
		expect(openSignups([entry('a', { registration: unl })], now)).toBe(true);
		expect(openSignups([entry('a', { registration: { ...unl, deadline: '2026-10-31T00:00:00Z' } })], now)).toBe(false);
		expect(openSignups([entry('free')], now)).toBe(false);
		expect(openSignups([entry('past', { kind: 'commit', registration: unl })], now)).toBe(false);
	});
});

describe('closesIn', () => {
	const DAY = 86_400_000;
	const now = Date.parse('2026-10-28T12:00:00Z');
	const at = (ms: number) => new Date(now + ms).toISOString();

	it('counts whole days left', () => {
		expect(closesIn(at(14 * DAY + 3_600_000), now)).toEqual({ days: 14 });
		expect(closesIn(at(2 * DAY), now)).toEqual({ days: 2 });
		expect(closesIn(at(DAY), now)).toEqual({ days: 1 });
	});

	it('says "less than a day" in the last 24 hours', () => {
		expect(closesIn(at(DAY - 1), now)).toEqual({ days: 0 });
		expect(closesIn(at(1), now)).toEqual({ days: 0 });
	});

	it('has nothing to say once the deadline passed (exclusive, like the admin), with no deadline or an unreadable one', () => {
		expect(closesIn(at(0), now)).toBeUndefined();
		expect(closesIn(at(-DAY), now)).toBeUndefined();
		expect(closesIn(undefined, now)).toBeUndefined();
		expect(closesIn('mañana', now)).toBeUndefined();
	});
});

describe('closesInLabel', () => {
	it('picks the wording by the days left', () => {
		expect(closesInLabel(14)).toEqual({ key: 'poster.closesIn', vars: { days: 14 } });
		expect(closesInLabel(2)).toEqual({ key: 'poster.closesIn', vars: { days: 2 } });
		expect(closesInLabel(1)).toEqual({ key: 'poster.closesInOne' });
		expect(closesInLabel(0)).toEqual({ key: 'poster.closesSoon' });
	});
});

describe('ticketDate', () => {
	const dated = (overrides: Partial<TimelineEntry> = {}) =>
		entry('d', { date: '2026-11-12', stamp: '12 nov 2026', ...overrides });

	it('splits the stamp into the big day, the month and the year', () => {
		expect(ticketDate(dated())).toEqual({ day: '12', month: 'nov', year: '2026' });
	});

	it("gives a month-only date the month in the day's place", () => {
		expect(ticketDate(dated({ date: '2026-12-01', stamp: 'dic 2026', datePrecision: 'month' }))).toEqual({
			day: 'dic',
			month: '2026',
		});
	});

	it('keeps the stamp when the date cannot be read', () => {
		expect(ticketDate(dated({ date: 'nope' }))).toEqual({ day: '12', month: 'nov', year: '2026' });
	});

	it('is empty for an undated activity', () => {
		expect(ticketDate(entry('u', { date: undefined, stamp: undefined }))).toBeUndefined();
	});
});
