import { expect, test, type Page } from '@playwright/test';
import { newsItem, payload } from '../src/lib/admin-content/test-fixtures';
import { buildSite, serveDirectory, startMockAdmin, type MockAdmin, type StaticSite } from './support/admin-site';
import { blockingViolations, open as openUrl, overflow } from './support/page';

// The news list and the news posts on a real build against a mock admin with four posts: the
// newest with the admin's cover, the others without one (text only). Serial: one build.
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
			newsItem({
				slug: 'siguenos-en-redes',
				title: 'Síguenos en redes',
				publishedAt: '2026-10-15',
				cover: {
					url: 'https://res.cloudinary.com/demo/image/upload/v1/aso/redes.jpg',
					width: 1200,
					height: 800,
					alt: 'Portada de redes',
				},
			}),
			newsItem({ slug: 'bienvenida', title: 'Bienvenida al ciclo', publishedAt: '2026-10-01', cover: null }),
		],
	});

const NEWEST = '/novedades/estrenamos-sitio-web/';
const OLDER = '/novedades/propone-un-taller/';

let admin: MockAdmin;
let site: StaticSite;

const open = (page: Page, path: string) => openUrl(page, `${site.url}${path}`);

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

for (const width of [1440, 1024, 768, 390, 320]) {
	test(`the news list and a post have no horizontal overflow at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/novedades/', '/en/novedades/', NEWEST, `/en${NEWEST}`, OLDER]) {
			await open(page, path);
			expect(await overflow(page), `${path} scrolls sideways`).toBe(0);
		}
	});
}

test.describe('news cards', () => {
	for (const width of [1440, 1280, 1024]) {
		test(`at ${width}px no card title splits a word across lines`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await open(page, '/novedades/');
			// With breaking inside words turned off, a title whose longest word does not fit would stick out of its box.
			const split = await page.locator('.nc-title').evaluateAll((titles) =>
				titles
					.filter((title) => {
						(title as HTMLElement).style.overflowWrap = 'normal';
						return title.scrollWidth > title.clientWidth + 1;
					})
					.map((title) => title.textContent?.trim()),
			);
			expect(split).toEqual([]);
		});
	}
});

test.describe('news list', () => {
	test('at 1440 the newest post is a lead row with a 7/12 photo, and the rest sit in columns under it', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/novedades/');
		await expect(page.getByRole('heading', { level: 1, name: 'Novedades' })).toBeVisible();
		await expect(page.locator('header nav a[aria-current="page"]').first()).toHaveAttribute('href', '/novedades');

		const lead = page.locator('[data-news-lead]');
		await expect(lead.getByRole('heading', { level: 2, name: 'Estrenamos sitio web' })).toBeVisible();
		const row = (await lead.boundingBox())!;
		const photo = (await lead.locator('.nc-photo').boundingBox())!;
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
		expect(first.width / row.width).toBeGreaterThan(0.28);
		expect(first.width / row.width).toBeLessThan(0.36);
		expect(second.x).toBeGreaterThan(first.x + first.width);
		expect(first.y).toBeGreaterThan(row.y + row.height - 1);
		// A 16:9 photo across the column of a post that has a cover.
		const cardPhoto = (await cards.nth(1).locator('.nc-photo').boundingBox())!;
		expect(cardPhoto.width / cardPhoto.height).toBeCloseTo(16 / 9, 1);
	});

	test("a post shows the admin's cover, and no picture while it has none", async ({ page }) => {
		await open(page, '/novedades/');
		const cover = page.locator('[data-news-lead] .nc-photo');
		await expect(cover.locator('img')).toHaveAttribute('src', /res\.cloudinary\.com/);
		await expect(page.locator('[data-news-cards] > li').first().locator('.nc-photo, img')).toHaveCount(0);
	});
});

test.describe('news post', () => {
	test('at 1440 the share controls stay in view while the prose scrolls past', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, NEWEST);
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		await expect(page.locator('header nav a[aria-current="page"]').first()).toHaveAttribute('href', '/novedades');
		const share = page.getByRole('region', { name: 'Compartir' });
		await expect(share).toHaveCount(1);
		await expect(share.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
		await expect(share.getByRole('button', { name: 'Copiar enlace' })).toBeVisible();

		const prose = page.locator('main .news-prose');
		for (const at of [0.4, 0.8]) {
			await prose.evaluate((element, fraction) => {
				const rect = element.getBoundingClientRect();
				window.scrollTo(0, window.scrollY + rect.top + rect.height * fraction - window.innerHeight / 2);
			}, at);
			await expect(prose).toBeInViewport();
			const box = (await share.boundingBox())!;
			expect(box.y, `share at ${at}`).toBeGreaterThanOrEqual(0);
			expect(box.y + box.height, `share at ${at}`).toBeLessThanOrEqual(900);
		}
	});

	test('the photo comes first, then the text at a readable measure, then what to read next', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, NEWEST);
		const figure = page.locator('main .post-photo');
		await expect(figure.locator('img')).toHaveAttribute('alt', COVER_ALT);
		const related = page.locator('section[aria-labelledby="related-title"]');
		await expect(related.getByRole('heading', { level: 2, name: 'Sigue leyendo' })).toBeVisible();
		await expect(related.locator('img')).toHaveCount(0);
		await expect(related.getByRole('heading', { level: 3 })).toHaveCount(3);
		const [photo, prose, next] = [
			(await figure.boundingBox())!,
			(await page.locator('main .news-prose').boundingBox())!,
			(await related.boundingBox())!,
		];
		expect(prose.y).toBeGreaterThan(photo.y + photo.height);
		expect(next.y).toBeGreaterThan(prose.y + prose.height);
		expect(prose.width).toBeLessThan(760);

		// The way back is at the top; the end keeps only «Ver todas las novedades».
		const back = page.locator('[data-post-back]');
		await expect(back).toHaveAttribute('href', '/novedades');
		await expect(back).toContainText('Todas las novedades');
		expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		expect((await back.boundingBox())!.y).toBeLessThan(
			(await page.getByRole('heading', { level: 1 }).boundingBox())!.y,
		);
		const end = page.locator('[data-post-end]');
		await expect(end.getByRole('link')).toHaveCount(1);
		await expect(end.getByRole('link', { name: /Ver todas las novedades/ })).toHaveAttribute('href', '/novedades');
	});

	test('a post without a cover starts at its text, with no empty room for a photo', async ({ page }) => {
		await open(page, OLDER);
		await expect(page.locator('main .post-photo, main img')).toHaveCount(0);
		const [head, prose] = [
			(await page.locator('main .page-head').boundingBox())!,
			(await page.locator('main .news-prose').boundingBox())!,
		];
		expect(prose.y - (head.y + head.height)).toBeLessThan(140);
	});

	test('a post and the list have no serious or critical axe violations', async ({ page }) => {
		for (const path of ['/novedades/', NEWEST]) {
			await open(page, path);
			expect(await blockingViolations(page), path).toEqual([]);
		}
	});
});
