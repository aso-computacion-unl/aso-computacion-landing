import { expect, test, type Page } from '@playwright/test';
import { image, payload } from '../src/lib/admin-content/test-fixtures';
import type { PublicEvent } from '../src/lib/admin-content/types';
import { buildSite, serveDirectory, startMockAdmin, type StaticSite } from './support/admin-site';
import { blockingViolations, event, open, overflow } from './support/page';

// Actividades: what the ASO already did, as photos, with any number of them. Real builds against a mock admin, serial.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

const past = (n: number): PublicEvent[] =>
	Array.from({ length: n }, (_, i) => event(`pasada-${i}`, `Actividad pasada ${i}`, -10 - i * 25));
const CASES: Record<string, PublicEvent[]> = {
	none: [event('futura', 'Taller por venir', 20)],
	one: past(1),
	// The third has no photo, the fourth no exact day, the fifth neither date, hour, place nor description.
	many: past(12).map((item, i) => {
		if (i === 2) return { ...item, photos: [] };
		if (i === 3) return { ...item, datePrecision: 'month' as const, photos: [image({ width: 800, height: 1200 })] };
		return item;
	}),
	bare: [
		...past(1),
		event('sin-nada', 'Actividad sin datos', -40, {
			date: null,
			hora: null,
			lugar: null,
			para: null,
			description: null,
			photos: [],
		}),
	],
};

const sites: Record<string, StaticSite> = {};
const closing: (() => Promise<void>)[] = [];

test.beforeAll(async () => {
	test.setTimeout(240_000);
	for (const [name, events] of Object.entries(CASES)) {
		const admin = await startMockAdmin({ content: payload({ events }) });
		const built = await buildSite(`activities-${name}`, { ADMIN_CONTENT_URL: `${admin.url}/api/public/content` });
		expect(built.exitCode, built.output).toBe(0);
		expect(built.output).not.toMatch(/fell back/);
		sites[name] = await serveDirectory(built.outDir);
		closing.push(admin.close, sites[name].close);
	}
});
test.afterAll(async () => {
	await Promise.all(closing.map((close) => close()));
});

const section = (page: Page) => page.locator('#actividades');
const items = (page: Page) => section(page).locator('.done-item');
const visible = (page: Page) => section(page).locator('.done-item:visible');

test('with none the section and its links are not there', async ({ page }) => {
	await open(page, `${sites.none.url}/`);
	await expect(section(page)).toHaveCount(0);
	await expect(page.locator('a[href="#actividades"]')).toHaveCount(0);
});

test('with one it stands there with its photo and its date, with no button for older ones', async ({ page }) => {
	await open(page, `${sites.one.url}/`);
	await expect(visible(page)).toHaveCount(1);
	await expect(visible(page).locator('h3')).toHaveText('Actividad pasada 0');
	await expect(visible(page).locator('img')).toBeVisible();
	await expect(visible(page).locator('> p')).toHaveText(/^\s*\d{1,2} de [a-z]+ de \d{4}\s*$/);
	await expect(section(page).locator('.done-older')).toHaveCount(0);
});

test('with many shows the five newest, and the older ones behind one button', async ({ page }) => {
	await open(page, `${sites.many.url}/`);
	const names = (n: number) => Array.from({ length: n }, (_, i) => `Actividad pasada ${i}`);
	await expect(visible(page).locator('h3')).toHaveText(names(5));
	const more = section(page).locator('summary');
	await expect(more).toHaveText('Ver las 7 anteriores');
	await more.click();
	await expect(visible(page).locator('h3')).toHaveText(names(12));
	await more.press('Enter');
	await expect(visible(page)).toHaveCount(5);
});

test('an activity with no photo shows its date, and one with nothing says so', async ({ page }) => {
	await open(page, `${sites.many.url}/`);
	await expect(items(page).nth(2).locator('img')).toHaveCount(0);
	await expect(items(page).nth(2).locator('.done-photo .date')).toBeVisible();
	await expect(items(page).nth(2).locator('.done-photo .date')).toHaveText(/^\s*\d{1,2} [a-z]{3,4}\s*$/);
	// Only the month is known: no day is invented.
	await expect(items(page).nth(3).locator('> p')).toHaveText(/^\s*[A-Z][a-z]+ de \d{4}\s*$/);
	await open(page, `${sites.bare.url}/`);
	await expect(items(page).nth(1).locator('h3')).toHaveText('Actividad sin datos');
	await expect(items(page).nth(1).locator('> p')).toHaveText('Fecha por confirmar');
	await expect(items(page).nth(1)).not.toContainText(/null|undefined/);
});

test('a photo that does not load keeps its place, with the name and the date under it', async ({ page }) => {
	const size = () => items(page).first().locator('.done-photo').boundingBox();
	await open(page, `${sites.one.url}/`);
	const { width, height } = (await size())!;
	await page.unrouteAll();
	await page.route('https://res.cloudinary.com/**', (route) => route.abort());
	await page.goto(`${sites.one.url}/`);
	await section(page).scrollIntoViewIfNeeded();
	expect(await size()).toMatchObject({ width, height });
	await expect(items(page).first().locator('h3')).toBeVisible();
	await expect(items(page).first().locator('> p')).toHaveText(/\d{4}/);
});

test('on a wide screen the five stand at once: two large, then three', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await open(page, `${sites.many.url}/`);
	const boxes = await visible(page).evaluateAll((all) =>
		all.map((item) => {
			const { left, right, top, width } = item.getBoundingClientRect();
			return { left, right, top: Math.round(top), width: Math.round(width) };
		}),
	);
	const [a, b, c, d, e] = boxes;
	expect([b.top, d.top, e.top]).toEqual([a.top, c.top, c.top]);
	expect(c.top).toBeGreaterThan(a.top);
	expect(b.width).toBe(a.width);
	expect(a.width).toBeGreaterThan(c.width * 1.3);
	for (const { left, right } of boxes) {
		expect(left).toBeGreaterThanOrEqual(12);
		expect(right).toBeLessThanOrEqual(1440 - 12);
	}
	expect(await overflow(page)).toBe(0);
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('they go sideways in their own row, the next one peeks in and the page never does', async ({ page }) => {
		await open(page, `${sites.many.url}/`);
		await section(page).scrollIntoViewIfNeeded();
		await expect(items(page).nth(0)).toBeInViewport({ ratio: 0.5 });
		const next = (await items(page).nth(1).boundingBox())!;
		expect(next.x).toBeLessThan(390 - 20);
		expect(next.x + next.width).toBeGreaterThan(390);
		await section(page)
			.locator('.done')
			.first()
			.evaluate((list) => list.scrollTo({ left: list.scrollWidth, behavior: 'instant' }));
		const last = (await items(page).nth(4).boundingBox())!;
		expect(last.x).toBeGreaterThanOrEqual(0);
		expect(last.x + last.width).toBeLessThanOrEqual(390);
		expect(await overflow(page)).toBe(0);
		expect(await page.evaluate(() => window.scrollX)).toBe(0);
	});
});

test.describe('with reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	for (const name of ['one', 'many', 'bare']) {
		test(`has no serious or critical axe violations (${name})`, async ({ page }) => {
			await open(page, `${sites[name].url}/`);
			expect(await blockingViolations(page, '#actividades')).toEqual([]);
		});
	}
});
