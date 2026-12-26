// The posters of Inscripciones: which upcoming activities get one, and the words of the live seats. Pure: the page
// renders what this returns and src/scripts/posters.ts repaints it when the seats arrive.
import type { UiKey } from '../../i18n/ui';
import type { SeatView } from './seats';
import type { Ticket } from './tickets';

// One leading poster and the next two; the rest are named in one line and live in the admin's list.
export const POSTERS = 3;

export function choosePosters(tickets: readonly Ticket[]): { posters: Ticket[]; later: Ticket[] } {
	return { posters: tickets.slice(0, POSTERS), later: tickets.slice(POSTERS) };
}

// The order once the seats are known: the ones still open keep theirs, the ones with nothing left to sign up for go last.
export const openFirst = <T>(items: readonly T[], done: (item: T) => boolean): T[] => [
	...items.filter((item) => !done(item)),
	...items.filter(done),
];

export interface Words {
	key: UiKey;
	n: number;
}

const plural = <K extends string>(stem: K, n: number): `${K}.one` | `${K}.many` =>
	n === 1 ? `${stem}.one` : `${stem}.many`;

// Under a fifth of the seats, they are the last ones.
const LAST = 0.2;

export const capacityWords = (total: number): Words => ({ key: plural('seats.capacity', total), n: total });

// What is left. Nothing without a capacity, once it is full or closed.
export function leftWords({ state, free, total }: SeatView): Words | undefined {
	if (state !== 'open' || !free || !total) return undefined;
	return { key: plural(free < total * LAST ? 'seats.last' : 'seats.left', free), n: free };
}

// How many signed up. Nothing when nobody did yet, or once it is closed.
export function inWords({ state, registered }: SeatView): Words | undefined {
	if (state === 'closed' || !registered) return undefined;
	return { key: plural('seats.in', registered), n: registered };
}
