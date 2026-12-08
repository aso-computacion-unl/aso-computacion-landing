import type { ImageMetadata } from 'astro';
import { describe, expect, it } from 'vitest';
import type { Photo } from './model';
import { newsPhoto } from './news-photo';
import { toNews } from './news';
import { newsItem } from './test-fixtures';

const bundled = (name: string): Photo => ({
	src: { src: `/demo/${name}.jpg`, width: 1200, height: 800, format: 'jpg' } as ImageMetadata,
	alt: '',
});

const demo = [bundled('a'), bundled('b'), bundled('c')];

const ctx = { today: '2026-12-08', resolveLocal: () => undefined, locale: 'es' as const };
const story = (overrides: Parameters<typeof newsItem>[0] = {}) => toNews([newsItem(overrides)], ctx)[0];

describe('newsPhoto', () => {
	it("shows the admin's cover, with the admin's alt, whenever the story has one", () => {
		const chosen = newsPhoto(
			story({ cover: { url: 'https://res.cloudinary.com/x/c.jpg', width: 1200, height: 800, alt: 'Cartel' } }),
			0,
			demo,
		);
		expect(chosen.demo).toBe(false);
		expect(chosen.photo).toMatchObject({ src: 'https://res.cloudinary.com/x/c.jpg', alt: 'Cartel' });
	});

	it('brings a landing demo photo back once the admin removes the cover', () => {
		expect(newsPhoto(story(), 0, demo).demo).toBe(false);
		expect(newsPhoto(story({ cover: null }), 0, demo)).toEqual({ photo: demo[0], demo: true });
	});

	it('gives each story of the list its own demo photo, in turn', () => {
		const bare = story({ cover: null });
		expect([0, 1, 2, 3].map((index) => newsPhoto(bare, index, demo).photo)).toEqual([
			demo[0],
			demo[1],
			demo[2],
			demo[0],
		]);
	});
});
