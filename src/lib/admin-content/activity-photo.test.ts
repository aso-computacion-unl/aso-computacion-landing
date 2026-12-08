import type { ImageMetadata } from 'astro';
import { describe, expect, it } from 'vitest';
import { activityPhoto, type DemoPhotos } from './activity-photo';
import type { Photo } from './model';
import { image, payload } from './test-fixtures';
import { toTimelineEntry } from './timeline';

const bundled = (name: string): Photo => ({
	src: { src: `/demo/${name}.jpg`, width: 1200, height: 800, format: 'jpg' } as ImageMetadata,
	alt: `Foto de ejemplo: ${name}`,
});

const demo: DemoPhotos = {
	byId: { 'taller-git': bundled('taller-git') },
	byType: { charla: bundled('charla'), evento: bundled('evento') },
	fallback: bundled('default'),
};

const ctx = { today: '2026-12-07', resolveLocal: () => undefined, locale: 'es' as const };
const pastEvent = (overrides: Partial<ReturnType<typeof payload>['events'][number]> = {}) =>
	toTimelineEntry({ ...payload().events[0], date: '2026-05-20', ...overrides }, ctx);

describe('activityPhoto', () => {
	it("shows the admin's photo (the event's first photo) whenever the admin has one", () => {
		const entry = pastEvent({
			slug: 'taller-git',
			type: 'charla',
			photos: [image({ alt: 'Taller en el laboratorio' })],
		});
		const chosen = activityPhoto(entry, demo);
		expect(chosen.demo).toBe(false);
		expect(chosen.photo).toMatchObject({ src: image().url, alt: 'Taller en el laboratorio' });
	});

	it('brings the demo photo back once the admin removes the photo', () => {
		const withPhoto = activityPhoto(pastEvent({ slug: 'taller-git', photos: [image()] }), demo);
		const removed = activityPhoto(pastEvent({ slug: 'taller-git', photos: [] }), demo);
		expect(withPhoto.demo).toBe(false);
		expect(removed).toEqual({ photo: demo.byId['taller-git'], demo: true });
	});

	it('matches the demo photo by the activity first, then by its type, then the default', () => {
		expect(activityPhoto(pastEvent({ slug: 'taller-git', type: 'charla', photos: [] }), demo).photo).toBe(
			demo.byId['taller-git'],
		);
		expect(activityPhoto(pastEvent({ slug: 'otra-charla', type: 'charla', photos: [] }), demo).photo).toBe(
			demo.byType.charla,
		);
		expect(activityPhoto(pastEvent({ slug: 'sin-par', type: 'taller', photos: [] }), demo).photo).toBe(demo.fallback);
		expect(activityPhoto(pastEvent({ slug: 'sin-tipo', type: null, photos: [] }), demo).photo).toBe(demo.fallback);
	});
});
