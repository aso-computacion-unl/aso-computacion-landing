import { describe, expect, it } from 'vitest';
import { capacityWords, choosePosters, inWords, leftWords, openFirst } from './posters';
import { seatView, type Seat } from './seats';
import type { Ticket } from './tickets';

const ticket = (id: string) => ({ entry: { id }, mode: 'unl' }) as Ticket;
const seat = (overrides: Partial<Seat> = {}) =>
	seatView({ slug: 'x', capacity: 40, registered: 27, seatsLeft: 13, status: 'open', ...overrides });

describe('choosePosters', () => {
	it('gives a poster to the three nearest activities and names the rest', () => {
		const { posters, later } = choosePosters(['a', 'b', 'c', 'd', 'e'].map(ticket));
		expect(posters.map(({ entry }) => entry.id)).toEqual(['a', 'b', 'c']);
		expect(later.map(({ entry }) => entry.id)).toEqual(['d', 'e']);
		expect(choosePosters([])).toEqual({ posters: [], later: [] });
	});
});

describe('openFirst', () => {
	it('sends the full ones last and keeps the order of the rest', () => {
		expect(openFirst(['a', 'b', 'c'], (id) => id === 'a')).toEqual(['b', 'c', 'a']);
		expect(openFirst(['a', 'b'], () => false)).toEqual(['a', 'b']);
	});
});

describe('the words of the seats', () => {
	it('say how many are left, in the singular too', () => {
		expect(leftWords(seat())).toEqual({ key: 'seats.left.many', n: 13 });
		expect(leftWords(seat({ capacity: 5, registered: 4, seatsLeft: 1 }))).toEqual({ key: 'seats.left.one', n: 1 });
	});

	it('call them the last ones under a fifth of the total', () => {
		expect(leftWords(seat({ registered: 33, seatsLeft: 7 }))).toEqual({ key: 'seats.last.many', n: 7 });
		expect(leftWords(seat({ registered: 32, seatsLeft: 8 }))).toEqual({ key: 'seats.left.many', n: 8 });
		expect(leftWords(seat({ registered: 39, seatsLeft: 1 }))).toEqual({ key: 'seats.last.one', n: 1 });
	});

	it('have nothing left to say when it is full, closed or has no capacity', () => {
		expect(leftWords(seat({ registered: 40, seatsLeft: 0, status: 'full' }))).toBeUndefined();
		expect(leftWords(seat({ status: 'closed' }))).toBeUndefined();
		expect(leftWords(seat({ capacity: null, seatsLeft: null }))).toBeUndefined();
	});

	it('say how many signed up only when somebody did', () => {
		expect(inWords(seat())).toEqual({ key: 'seats.in.many', n: 27 });
		expect(inWords(seat({ registered: 1 }))).toEqual({ key: 'seats.in.one', n: 1 });
		expect(inWords(seat({ registered: 0 }))).toBeUndefined();
		expect(inWords(seat({ capacity: null, seatsLeft: null }))).toEqual({ key: 'seats.in.many', n: 27 });
		expect(inWords(seat({ status: 'closed' }))).toBeUndefined();
	});

	it('name the capacity the build knows', () => {
		expect(capacityWords(40)).toEqual({ key: 'seats.capacity.many', n: 40 });
		expect(capacityWords(1)).toEqual({ key: 'seats.capacity.one', n: 1 });
	});
});
