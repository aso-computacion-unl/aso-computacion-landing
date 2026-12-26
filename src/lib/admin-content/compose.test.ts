import type { ImageMetadata } from 'astro';
import { describe, expect, it } from 'vitest';
import { composeSiteContent, type Baseline } from './compose';
import type { LoadedContent } from './load';
import type { Photo } from './model';
import { impactStat, newsItem, payload, sponsor, testimonial } from './test-fixtures';

const NOW = new Date('2026-10-22T15:00:00Z');
const local = (path: string) => ({ src: path, width: 10, height: 10, format: 'jpg' }) as unknown as ImageMetadata;
const resolveLocal = (path: string) => local(path);
const photo = (name: string): Photo => ({ src: local(name), alt: name });

const baseline: Baseline = {
	site: {
		name: 'ASO',
		tagline: 'base tagline',
		headline: ['a'],
		description: 'base desc',
		about: 'base about',
	},
	navLinks: [
		{ label: 'Actividades', href: '#actividades' },
		{ label: 'Novedades', href: '/novedades' },
		{ label: 'Nosotros', href: '#nosotros' },
		{ label: 'Directiva', href: '#directiva' },
		{ label: 'FAQ', href: '#faq' },
		{ label: 'Redes', href: '#redes' },
	],
	demo: {
		events: [
			{
				id: 'demo-future',
				date: '2026-12-11',
				stamp: '11 dic 2026',
				title: 'Demo future',
				demo: true,
				image: photo('future.jpg'),
			},
			{
				id: 'demo-past',
				date: '2026-05-20',
				stamp: '20 may 2026',
				title: 'Demo past',
				demo: true,
				image: photo('past.jpg'),
			},
		],
		pillars: [{ id: 'demo-pillar', word: 'VOZ', title: 'Demo pillar', text: 't', demo: true }],
		faqItems: [{ topic: 'costo', q: 'Demo?', a: 'Sí.' }],
	},
};

const api = (content = payload()): LoadedContent => ({ source: 'api', content });
const fallback = (content = payload({ events: [], faqs: [], pillars: [] })): LoadedContent => ({
	source: 'fallback',
	content,
	reason: 'test',
});
const compose = (loaded: LoadedContent, now = NOW) => composeSiteContent({ loaded, baseline, now, resolveLocal });

describe('composeSiteContent: month-only dates', () => {
	const e = payload().events[0];

	it('shows the month chip and orders by the first of the month', () => {
		const events = [
			{ ...e, slug: 'dated', date: '2026-02-05', datePrecision: 'day' as const, highlights: [] },
			{ ...e, slug: 'month', date: '2026-02-01', datePrecision: 'month' as const, highlights: [] },
		];
		const timeline = compose(api(payload({ events }))).timeline;
		const month = timeline.find((entry) => entry.id === 'month');
		expect(month?.stamp).toBe('feb 2026');
		expect(timeline.map((entry) => entry.id).filter((id) => id === 'dated' || id === 'month')).toEqual([
			'dated',
			'month',
		]);
	});
});

describe('composeSiteContent: API path', () => {
	it('never adds demo content', () => {
		const result = compose(api(payload({ events: [], faqs: [], pillars: [] })));
		expect(result.timeline).toEqual([]);
		expect(result.faqItems).toEqual([]);
		expect(result.pillars).toEqual([]);
	});

	it('lays out the timeline as upcoming, then past, undated last', () => {
		const e = payload().events[0];
		const events = [
			{ ...e, slug: 'later', date: '2026-12-01' },
			{ ...e, slug: 'sooner', date: '2026-11-01' },
			{ ...e, slug: 'last-month', date: '2026-09-01' },
			{ ...e, slug: 'undated', date: null },
		];
		const result = compose(api(payload({ events })));
		expect(result.timeline.map((x) => `${x.id}:${x.kind}`)).toEqual([
			'later:upcoming',
			'sooner:upcoming',
			'last-month:commit',
			'undated:commit',
		]);
	});

	it('moves an event from upcoming to history as the build date passes it', () => {
		const e = { ...payload().events[0], slug: 'x', date: '2026-10-25' };
		expect(
			compose(api(payload({ events: [e] })), new Date('2026-10-25T12:00:00Z')).timeline.find((t) => t.id === 'x')?.kind,
		).toBe('upcoming');
		expect(
			compose(api(payload({ events: [e] })), new Date('2026-10-27T12:00:00Z')).timeline.find((t) => t.id === 'x')?.kind,
		).toBe('commit');
	});

	it('uses the settings when present and the landing copy when null', () => {
		expect(compose(api()).site.tagline).toBe('Tagline');
		expect(compose(api(payload({ settings: null }))).site.tagline).toBe('base tagline');
	});

	it('does not invent or drop entries: counts match the payload', () => {
		const content = payload();
		const result = compose(api(content));
		expect(result.faqItems).toHaveLength(content.faqs.length);
		expect(result.pillars).toHaveLength(content.pillars.length);
		expect(result.socials).toHaveLength(content.socials.length);
		expect(result.team).toHaveLength(content.board.length);
		expect(result.timeline).toHaveLength(content.events.length);
	});

	it('hides nav links of sections with nothing to show', () => {
		const bare = compose(api(payload({ faqs: [], board: [], socials: [] })));
		expect(bare.navLinks.map((l) => l.href)).toEqual(['#actividades', '/novedades', '#nosotros']);
		expect(compose(api()).navLinks).toHaveLength(6);
	});

	it('hides the FAQ link when there are only free commands', () => {
		const commands = [{ id: '1', command: 'horario', description: 'd', output: 'o' }];
		const result = compose(api(payload({ faqs: [], board: [], socials: [], commands })));
		expect(result.navLinks.map((l) => l.href)).toEqual(['#actividades', '/novedades', '#nosotros']);
	});

	it('lists news newest first, with the three latest for the home, and always links the news page', () => {
		const news = ['2026-01-01', '2026-04-01', '2026-02-01', '2026-03-01'].map((publishedAt) =>
			newsItem({ slug: `n-${publishedAt}`, publishedAt }),
		);
		const withNews = compose(api(payload({ news })));
		expect(withNews.news.map((entry) => entry.date)).toEqual(['2026-04-01', '2026-03-01', '2026-02-01', '2026-01-01']);
		expect(withNews.latestNews.map((entry) => entry.date)).toEqual(['2026-04-01', '2026-03-01', '2026-02-01']);
		expect(withNews.navLinks.map((link) => link.href)).toEqual([
			'#actividades',
			'/novedades',
			'#nosotros',
			'#directiva',
			'#faq',
			'#redes',
		]);

		const without = compose(api());
		expect(without.news).toEqual([]);
		expect(without.latestNews).toEqual([]);
		// The news page exists without news too (it says there is nothing yet), so the header keeps its link.
		expect(without.navLinks.map((link) => link.href)).toContain('/novedades');
	});

	it('has no news on the fallback path: the demo placeholders never include any', () => {
		const result = compose(fallback());
		expect(result.news).toEqual([]);
		expect(result.navLinks.map((link) => link.href)).toContain('/novedades');
	});
});

describe('composeSiteContent: fallback path', () => {
	it('merges the demo events by date, keeping real ones, and derives their kind', () => {
		const result = compose(fallback());
		expect(result.timeline.map((t) => `${t.id}:${t.kind}`)).toEqual(['demo-future:upcoming', 'demo-past:commit']);
		expect(result.timeline.filter((t) => t.demo)).toHaveLength(2);
	});

	it('interleaves real and demo history newest first, undated last', () => {
		const e = payload().events[0];
		const content = payload({
			events: [
				{ ...e, slug: 'real-april', date: '2026-04-14' },
				{ ...e, slug: 'real-undated', date: null },
				{ ...e, slug: 'real-june', date: '2026-06-01' },
			],
			faqs: [],
			pillars: [],
		});
		const ids = compose(fallback(content)).timeline.map((t) => t.id);
		expect(ids.filter((id) => id !== 'demo-future')).toEqual(['real-june', 'demo-past', 'real-april', 'real-undated']);
	});

	it('turns a demo event into history once its date passes', () => {
		const result = compose(fallback(), new Date('2027-01-05T12:00:00Z'));
		expect(result.timeline.find((t) => t.id === 'demo-future')?.kind).toBe('commit');
	});

	it('fills empty FAQ and pillars with the demo ones, but not when the snapshot has real ones', () => {
		const empty = compose(fallback());
		expect(empty.faqItems.map((f) => f.q)).toEqual(['Demo?']);
		expect(empty.pillars.map((p) => p.id)).toEqual(['demo-pillar']);
		const real = compose(fallback(payload({ events: [] })));
		expect(real.faqItems.map((f) => f.q)).toEqual(['¿Quién puede participar?']);
		expect(real.pillars.map((p) => p.title)).toEqual(['Representamos']);
	});

	it('exposes the free commands, renamed when a FAQ topic already uses the name', () => {
		const command = { id: '1', command: 'tiene-costo', description: 'd', output: 'o' };
		const faqs = [{ question: '¿Tiene costo?', answer: 'No.', command: null }];
		const result = compose(api(payload({ faqs, commands: [command, { ...command, id: '2', command: 'horario' }] })));
		expect(result.faqItems.map((item) => item.topic)).toEqual(['tiene-costo']);
		expect(result.faqCommands.map((item) => item.name)).toEqual(['tiene-costo-2', 'horario']);
	});

	it('builds with no free commands when the payload has none', () => {
		expect(compose(api()).faqCommands).toEqual([]);
	});

	it('flags the FAQ as demo only while it is showing placeholders', () => {
		expect(compose(fallback()).faqIsDemo).toBe(true);
		expect(compose(fallback(payload({ events: [] }))).faqIsDemo).toBe(false);
		expect(compose(api(payload({ faqs: [] }))).faqIsDemo).toBe(false);
	});
});

describe('composeSiteContent: social proof', () => {
	const compose = (loaded: LoadedContent) => composeSiteContent({ loaded, baseline, now: NOW, resolveLocal });

	it('maps the three lists in admin order', () => {
		const site = compose(
			api(
				payload({
					impact: [impactStat(), impactStat({ value: '3 años', label: 'de trayectoria' })],
					testimonials: [testimonial()],
					sponsors: [sponsor(), sponsor({ name: 'Otro', url: null })],
				}),
			),
		);
		expect(site.impact.map((stat) => stat.value)).toEqual(['120+', '3 años']);
		expect(site.testimonials.map((item) => item.name)).toEqual(['Luis Torres']);
		expect(site.sponsors.map((item) => item.name)).toEqual(['Ejemplo S.A.', 'Otro']);
	});

	it('leaves every list empty (so each section hides) when the admin has none', () => {
		const site = compose(api());
		expect([site.impact, site.testimonials, site.sponsors]).toEqual([[], [], []]);
	});

	it('never invents demo social proof on the fallback path', () => {
		const site = compose({ source: 'fallback', content: payload(), reason: 'test' });
		expect([site.impact, site.testimonials, site.sponsors]).toEqual([[], [], []]);
	});
});
