import { describe, expect, it } from 'vitest';
import type { TimelineEntry } from '../admin-content/model';
import { ribbonItems, ribbonSets, type RibbonItem } from './ribbon';
import { chooseTickets } from './tickets';

const unl = { mode: 'unl' as const, href: 'https://admin.test/inscripciones/x', capacity: 40 };
const entry = (id: string, overrides: Partial<TimelineEntry> = {}): TimelineEntry => ({
	id,
	kind: 'upcoming',
	title: id,
	date: '2026-11-10',
	...overrides,
});

const upcoming = chooseTickets([
	entry('python', { title: 'Taller de Python para primer ciclo', date: '2026-11-12' }),
	entry('hack', { title: 'Hackatón', date: '2026-11-28', registration: unl }),
	entry('feria', { title: 'Feria de proyectos y cierre de ciclo', date: '2026-12-05' }),
	entry('later', { title: 'Cuarta', date: '2026-12-20' }),
]);

const REDES = '#redes';
const texts = (tickets: Parameters<typeof ribbonItems>[0], locale: 'es' | 'en' = 'es') =>
	ribbonItems(tickets, locale, REDES).map((item) => item.text);

describe('ribbonItems', () => {
	it('names the next three activities, then sends to the forum and to Instagram', () => {
		expect(ribbonItems(upcoming, 'es', REDES)).toEqual([
			{ text: 'Próximo: Taller de Python para primer ciclo · 12 nov', href: '#inscripciones-python' },
			{ text: 'Hackatón · 28 nov · cupos limitados', href: '#inscripciones-hack' },
			{ text: 'Feria de proyectos y cierre de ciclo · 5 dic · entrada libre', href: '#inscripciones-feria' },
			{ text: 'Pregunta en el foro', href: '#foro' },
			{ text: 'Todo se anuncia primero en Instagram', href: '#redes' },
		]);
	});

	it('sends the Instagram line wherever the page says (the profile when there is no Redes section)', () => {
		const profile = 'https://www.instagram.com/aso_computacion/';
		expect(ribbonItems([], 'es', profile).at(-1)).toEqual({
			text: 'Todo se anuncia primero en Instagram',
			href: profile,
		});
	});

	it('keeps every title whole: a word like "para" or "y" can be part of what the activity is', () => {
		const tickets = chooseTickets([
			entry('web', { title: 'Herramientas para desarrollo web', date: '2026-11-10' }),
			entry('git', { title: 'Taller de Git y GitHub', date: '2026-11-11' }),
		]);
		expect(texts(tickets).slice(0, 2)).toEqual([
			'Próximo: Herramientas para desarrollo web · 10 nov',
			'Taller de Git y GitHub · 11 nov · entrada libre',
		]);
	});

	it('speaks English on the English page', () => {
		const items = texts(
			chooseTickets([entry('ws', { title: 'Python workshop for first years', date: '2026-11-12' })]),
			'en',
		);
		expect(items).toEqual([
			'Next: Python workshop for first years · Nov 12',
			'Ask in the forum',
			'Everything is announced first on Instagram',
		]);
	});

	it('says "cupos limitados" only when the registration has a capacity', () => {
		const tickets = chooseTickets([
			entry('a', { title: 'Primera', date: '2026-11-01' }),
			entry('b', { title: 'Sin cupo', date: '2026-11-02', registration: { ...unl, capacity: undefined } }),
		]);
		expect(texts(tickets)[1]).toBe('Sin cupo · 2 nov');
	});

	it('never names a demo activity as if it were real', () => {
		const tickets = chooseTickets([
			entry('demo', { title: 'Ejemplo', date: '2026-11-01', demo: true }),
			entry('real', { title: 'Real', date: '2026-11-02' }),
		]);
		expect(texts(tickets)).toEqual([
			'Próximo: Real · 2 nov',
			'Pregunta en el foro',
			'Todo se anuncia primero en Instagram',
		]);
	});

	it('says only the month of an activity dated to the month, never an unconfirmed day', () => {
		const tickets = chooseTickets([entry('m', { title: 'Feria', date: '2026-11-01', datePrecision: 'month' })]);
		expect(texts(tickets)[0]).toBe('Próximo: Feria · nov');
		expect(texts(tickets, 'en')[0]).toBe('Next: Feria · Nov');
	});

	it('leaves the date out of an undated activity and keeps only the way out when nothing is coming', () => {
		expect(texts(chooseTickets([entry('x', { title: 'Sin fecha', date: undefined })]))[0]).toBe('Próximo: Sin fecha');
		expect(texts([])).toEqual(['Pregunta en el foro', 'Todo se anuncia primero en Instagram']);
	});
});

describe('ribbonSets', () => {
	const item = (text: string): RibbonItem => ({ text, href: '#foro' });
	const chars = (items: RibbonItem[]) => items.reduce((total, { text }) => total + text.length, 0);

	it('gives a short set enough copies to cover a wide screen after sliding one set away', () => {
		const items = [item('Pregunta en el foro'), item('Todo se anuncia primero en Instagram')];
		const sets = ribbonSets(items);
		expect((sets - 1) * chars(items)).toBeGreaterThanOrEqual(260);
		expect((sets - 2) * chars(items)).toBeLessThan(260);
	});

	it('always keeps at least one copy behind the reachable set, and none without items', () => {
		const long = Array.from({ length: 6 }, (_, i) => item(`Actividad ${i} con un nombre bastante largo y su fecha`));
		expect(ribbonSets(long)).toBe(2);
		expect(ribbonSets([])).toBe(0);
	});
});
