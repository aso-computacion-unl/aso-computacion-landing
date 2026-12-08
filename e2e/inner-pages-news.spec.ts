import { expect, test, type Page } from '@playwright/test';
import { newsItem, payload } from '../src/lib/admin-content/test-fixtures';
import {
	buildSite,
	PIXEL,
	serveDirectory,
	startMockAdmin,
	type MockAdmin,
	type StaticSite,
} from './support/admin-site';

// The news list and the news posts in the 05 style (S10), on a real build against a mock admin with four posts: the
// newest with the admin's cover, the others without one (they show a landing demo photo, S3). Serial: one build.
test.describe.configure({ mode: 'serial' });
test.use({ reducedMotion: 'reduce' });

const paragraph =
	'Un párrafo de la novedad, con suficiente texto para que el cuerpo ocupe varias líneas en pantalla. '.repeat(5);
const body = Array.from({ length: 8 }, () => paragraph.trim()).join('\n\n');
const COVER_ALT = 'Portada de la novedad';

const content = () =>
	payload({
		news: [
			newsItem({
				slug: 'estrenamos-sitio-web',
				title: 'Estrenamos sitio web',
				summary: 'Actividades, novedades y la directiva en un solo lugar.',
				publishedAt: '2026-10-22',
				body,
				cover: {
					url: 'https://res.cloudinary.com/demo/image/upload/v1/aso/news.jpg',
					width: 1200,
					height: 800,
					alt: COVER_ALT,
				},
			}),
			newsItem({ slug: 'propone-un-taller', title: 'Propón un taller', publishedAt: '2026-10-20', cover: null }),
			newsItem({ slug: 'siguenos-en-redes', title: 'Síguenos en redes', publishedAt: '2026-10-15', cover: null }),
			newsItem({ slug: 'bienvenida', title: 'Bienvenida al ciclo', publishedAt: '2026-10-01', cover: null }),
		],
	});

const NEWEST = '/novedades/estrenamos-sitio-web/';
const OLDER = '/novedades/propone-un-taller/';

let admin: MockAdmin;
let site: StaticSite;

const open = async (page: Page, path: string) => {
	await page.route('https://res.cloudinary.com/**', (route) =>
		route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
	);
	await page.goto(`${site.url}${path}`, { waitUntil: 'networkidle' });
	await page.evaluate(() => document.fonts.ready);
};

const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.beforeAll(async () => {
	test.setTimeout(240_000);
	admin = await startMockAdmin({ content: content() });
	const built = await buildSite('inner-pages-news', { ADMIN_CONTENT_URL: `${admin.url}/api/public/content` });
	expect(built.exitCode, built.output).toBe(0);
	expect(built.output).not.toMatch(/fell back/);
	site = await serveDirectory(built.outDir);
});

test.afterAll(async () => {
	await site?.close();
	await admin?.close();
});

for (const width of [1440, 1024, 390, 320]) {
	test(`the news list and a post have no horizontal overflow at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/novedades/', '/en/novedades/', NEWEST, `/en${NEWEST}`, OLDER]) {
			await open(page, path);
			expect(await overflow(page), `${path} scrolls sideways`).toBe(0);
		}
	});
}

test.describe('news list', () => {
	test('at 1440 the newest post is a lead row with a 7/12 photo, and the rest sit in two half columns', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/novedades/');
		await expect(page.getByRole('heading', { level: 1, name: 'Novedades' })).toBeVisible();
		await expect(page.locator('header nav a[aria-current="page"]').first()).toHaveAttribute('href', '/novedades');

		const lead = page.locator('[data-news-lead]');
		await expect(lead.getByRole('heading', { level: 2, name: 'Estrenamos sitio web' })).toBeVisible();
		const row = (await lead.boundingBox())!;
		const photo = (await lead.locator('figure').boundingBox())!;
		const text = (await lead.locator('h2').boundingBox())!;
		// 7/12 of the row less its share of the gap.
		expect(photo.width / row.width).toBeGreaterThan(0.52);
		expect(photo.width / row.width).toBeLessThan(0.6);
		expect(text.x).toBeGreaterThan(photo.x + photo.width);

		const cards = page.locator('[data-news-cards] > li');
		await expect(cards).toHaveCount(3);
		const [first, second] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
		expect(Math.abs(first.y - second.y)).toBeLessThan(1);
		expect(Math.abs(first.width - second.width)).toBeLessThan(1);
		expect(first.width / row.width).toBeGreaterThan(0.44);
		expect(first.width / row.width).toBeLessThan(0.5);
		expect(second.x).toBeGreaterThan(first.x + first.width);
		expect(first.y).toBeGreaterThan(row.y + row.height - 1);
		// A 16:9 photo across each half column.
		const cardPhoto = (await cards.nth(0).locator('figure').boundingBox())!;
		expect(cardPhoto.width / cardPhoto.height).toBeCloseTo(16 / 9, 1);

		// NUEVO only on the newest post.
		await expect(page.locator('main').getByText('Nuevo', { exact: true })).toHaveCount(1);
		await expect(lead.getByText('Nuevo', { exact: true })).toBeVisible();
	});

	test("every post shows a photo: the admin's cover, or a landing demo photo (S3)", async ({ page }) => {
		await open(page, '/novedades/');
		const cover = page.locator('[data-news-lead] figure');
		await expect(cover).toHaveAttribute('data-photo', 'admin');
		await expect(cover.locator('img')).toHaveAttribute('src', /res\.cloudinary\.com/);
		const demo = page.locator('[data-news-cards] > li figure').first();
		await expect(demo).toHaveAttribute('data-photo', 'demo');
		await expect(demo.locator('img')).toHaveAttribute('src', /^\/_astro\//);
		await expect(demo.locator('img')).toHaveAttribute('alt', '');
	});
});
