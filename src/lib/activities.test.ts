import { describe, expect, it } from 'vitest';
import { doneActivities, longDate, sentenceOf, weekday } from './activities';
import type { TimelineEntry } from './admin-content/model';

const entry = (id: string, overrides: Partial<TimelineEntry> = {}): TimelineEntry => ({
	id,
	kind: 'commit',
	title: id,
	date: '2026-04-14',
	...overrides,
});

describe('dates in words', () => {
	it('follow the language of the page', () => {
		expect(longDate(entry('a'), 'es')).toBe('14 de abril de 2026');
		expect(longDate(entry('a'), 'en')).toBe('April 14, 2026');
		expect(weekday(entry('a'), 'es')).toBe('Martes');
		expect(weekday(entry('a'), 'en')).toBe('Tuesday');
		// The calendar day, not the one of a time zone.
		expect(weekday(entry('s', { date: '2026-11-08' }), 'es')).toBe('Domingo');
	});

	it('never claim a day that is not confirmed', () => {
		const month = entry('m', { date: '2026-02-01', datePrecision: 'month' });
		expect(longDate(month, 'es')).toBe('Febrero de 2026');
		expect(longDate(month, 'en')).toBe('February 2026');
		expect(weekday(month, 'es')).toBeUndefined();
		expect(longDate(entry('u', { date: undefined }), 'es')).toBeUndefined();
	});
});

describe('sentenceOf', () => {
	it('adds what the event had inside to its description', () => {
		const branch = {
			name: 'x',
			commits: [
				{ id: 'a', title: 'FLISOL' },
				{ id: 'b', title: 'Casas abiertas' },
			],
		};
		expect(sentenceOf({ description: 'Vivimos:', branch })).toBe('Vivimos: FLISOL · Casas abiertas');
		expect(sentenceOf({ branch })).toBe('FLISOL · Casas abiertas');
		expect(sentenceOf({ description: 'Solo esto.' })).toBe('Solo esto.');
	});

	it('leaves the sentence out when there is nothing to say', () => {
		expect(sentenceOf({})).toBeUndefined();
	});
});

describe('doneActivities', () => {
	const past = (count: number) =>
		Array.from({ length: count }, (_, i) => entry(`e${i}`, { date: `${2026 - i}-01-10` }));

	it('leaves out what is still to come', () => {
		const { recent, older } = doneActivities([entry('soon', { kind: 'upcoming' }), ...past(2)]);
		expect(recent.map(({ id }) => id)).toEqual(['e0', 'e1']);
		expect(older).toEqual([]);
	});

	it('shows five and groups the older ones by year, undated last', () => {
		const many = [
			...past(5),
			entry('f', { date: '2020-08-01' }),
			entry('g', { date: '2020-02-01' }),
			entry('h', { date: '2019-02-01' }),
			entry('i', { date: undefined }),
		];
		const { recent, older, olderCount } = doneActivities(many);
		expect(recent).toHaveLength(5);
		expect(olderCount).toBe(4);
		expect(older.map(({ year, entries }) => [year, entries.map(({ id }) => id)])).toEqual([
			['2020', ['f', 'g']],
			['2019', ['h']],
			[undefined, ['i']],
		]);
	});

	it('is empty without a past', () => {
		expect(doneActivities([])).toEqual({ recent: [], older: [], olderCount: 0 });
	});
});
