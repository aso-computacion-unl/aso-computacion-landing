import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initPosters } from './posters';

// Stand-ins for the wall of posters, the visitor's clock and the admin's answer.
const NOW = Date.parse('2026-11-10T12:00:00Z');
const inDays = (days: number) => new Date(NOW + days * 86_400_000).toISOString();

const element = () => ({ hidden: false, textContent: '' });

function poster(slug: string, deadline?: string) {
	const names = new Set<string>();
	const parts = Object.fromEntries(['left', 'end', 'enroll'].map((name) => [name, element()]));
	parts.left.textContent = '40 cupos';
	parts.end.hidden = true;
	return {
		dataset: { poster: slug, deadline } as Record<string, string | undefined>,
		parts,
		classList: {
			add: (name: string) => names.add(name),
			contains: (name: string) => names.has(name),
		},
		querySelector: (selector: string) => parts[selector.replace(/\[data-(\w+)\]/, '$1')],
	};
}
type Poster = ReturnType<typeof poster>;

function wallOf(posters: Poster[], next?: string) {
	const note = { textContent: 'Viernes, 14:00' };
	const wall = {
		dataset: { seatsUrl: 'https://admin.example.test/seats' } as Record<string, string | undefined>,
		children: [...posters],
		querySelectorAll: () => posters,
		append: (...sorted: Poster[]) => (wall.children = sorted),
	};
	vi.stubGlobal('document', {
		documentElement: { lang: 'es' },
		querySelector: () => (next ? { dataset: { next }, querySelector: () => note } : null),
	});
	return { wall, note };
}
const seat = (slug: string, capacity: number | null, registered: number, status = 'open') => ({
	slug,
	capacity,
	registered,
	seatsLeft: capacity === null ? null : Math.max(0, capacity - registered),
	status,
});
const answer = (events: unknown[]) =>
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => new Response(JSON.stringify({ events }), { status: 200 })),
	);
async function run(wall: ReturnType<typeof wallOf>['wall']) {
	initPosters(wall as unknown as HTMLElement);
	await vi.waitFor(() => expect(wall.dataset.seats).toBeDefined());
	// What is painted comes right after the state of the wall.
	await Promise.resolve();
}
const order = (wall: ReturnType<typeof wallOf>['wall']) => wall.children.map(({ dataset }) => dataset.poster);

describe('initPosters', () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(NOW);
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('closes a deadline that passed since the build and sends it last', async () => {
		answer([seat('a', 40, 10)]);
		const [closed, open] = [poster('a', inDays(-1)), poster('b', inDays(5))];
		const { wall } = wallOf([closed, open]);
		await run(wall);
		expect(closed.parts.end).toMatchObject({ hidden: false, textContent: 'Inscripciones cerradas' });
		expect(closed.parts.enroll.hidden && closed.parts.left.hidden).toBe(true);
		expect(order(wall)).toEqual(['b', 'a']);
	});

	it('paints what is left, also in the card of the hero', async () => {
		answer([seat('a', 40, 27), seat('b', 60, 59), seat('c', null, 1)]);
		const [some, last, noLimit] = [poster('a'), poster('b'), poster('c')];
		const { wall, note } = wallOf([some, last, noLimit], 'a');
		await run(wall);
		expect(wall.dataset.seats).toBe('live');
		expect(some.parts.left.textContent).toBe('Quedan 13 cupos');
		expect(last.parts.left.textContent).toBe('Último cupo');
		expect(noLimit.parts.left.hidden).toBe(true);
		expect(note.textContent).toBe('Quedan 13 cupos');
		expect(order(wall)).toEqual(['a', 'b', 'c']);
	});

	it('sends the full one last, with its words where the button was', async () => {
		answer([seat('a', 40, 40, 'full'), seat('b', 60, 3, 'closed'), seat('c', 30, 1)]);
		const posters = [poster('a'), poster('b'), poster('c')];
		const { wall, note } = wallOf(posters, 'a');
		await run(wall);
		expect(order(wall)).toEqual(['c', 'a', 'b']);
		expect(posters[0].parts.end.textContent).toBe('Se llenó');
		expect(posters[0].parts.enroll.hidden).toBe(true);
		expect(posters[1].parts.end.textContent).toBe('Inscripciones cerradas');
		expect(note.textContent).toBe('Se llenó');
	});

	it('changes nothing when the seats do not answer', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Promise.reject(new Error('offline'))),
		);
		const open = poster('a');
		const { wall, note } = wallOf([open], 'a');
		await run(wall);
		expect(wall.dataset.seats).toBe('none');
		expect(open.parts.left.textContent).toBe('40 cupos');
		expect(open.parts.end.hidden).toBe(true);
		expect(open.parts.enroll.hidden).toBe(false);
		expect(note.textContent).toBe('Viernes, 14:00');
	});

	it('asks nobody when the admin is not known', () => {
		const fetch = vi.fn();
		vi.stubGlobal('fetch', fetch);
		const { wall } = wallOf([poster('a')]);
		wall.dataset.seatsUrl = undefined;
		initPosters(wall as unknown as HTMLElement);
		expect(fetch).not.toHaveBeenCalled();
	});
});
