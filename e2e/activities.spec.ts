import { expect, test, type Page } from '@playwright/test';
import { image, payload } from '../src/lib/admin-content/test-fixtures';
import type { PublicEvent } from '../src/lib/admin-content/types';
import { buildSite, serveDirectory, startMockAdmin, type StaticSite } from './support/admin-site';
import { blockingViolations, event, moving, open, overflow, withGraphics } from './support/page';

// Actividades: what the ASO already did, with any number of them. Real builds against a mock admin, serial.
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
const row = (page: Page, i: number) => section(page).locator('.done-row').nth(i);
const shown = (page: Page) => section(page).locator('.done-panel:visible');

// The brackets are on what is shown.
const held = (page: Page) =>
	page.evaluate(() => {
		const box = document.querySelector('#actividades .held-box')!.getBoundingClientRect();
		const pair = document.querySelector('[data-pair="activities"]')!.getBoundingClientRect();
		return Math.max(...(['x', 'y', 'width', 'height'] as const).map((side) => Math.abs(box[side] - pair[side])));
	});

test('with none the section and its links are not there', async ({ page }) => {
	await open(page, `${sites.none.url}/`);
	await expect(section(page)).toHaveCount(0);
	await expect(page.locator('a[href="#actividades"]')).toHaveCount(0);
});

test('with one it is open, with no button for older ones', async ({ page }) => {
	await open(page, `${sites.one.url}/`);
	await expect(section(page).locator('.done-row')).toHaveCount(1);
	await expect(shown(page)).toHaveCount(1);
	await expect(section(page).locator('.done-more')).toHaveCount(0);
});

test('with many shows the five newest, and the older ones by year behind one button', async ({ page }) => {
	await open(page, `${sites.many.url}/`);
	const visible = section(page).locator('.done-row:visible');
	await expect(visible).toHaveCount(5);
	await expect(visible.locator('b')).toHaveText([0, 1, 2, 3, 4].map((i) => `Actividad pasada ${i}`));
	const more = section(page).getByRole('button', { name: 'Ver las 7 anteriores' });
	await more.click();
	await expect(visible).toHaveCount(12);
	await expect(section(page).locator('.done-older > h3').first()).toHaveText(/^\d{4}$/);
	await section(page).getByRole('button', { name: 'Ocultar las anteriores' }).click();
	await expect(visible).toHaveCount(5);
});

test('an activity with no photo shows its date, and one with nothing says so', async ({ page }) => {
	await open(page, `${sites.many.url}/`);
	await row(page, 2).click();
	await expect(shown(page)).toHaveCount(1);
	await expect(shown(page).locator('[data-date]')).toBeVisible();
	await expect(shown(page).locator('.big-date')).toHaveText(/^\s*\d{1,2}\s*[a-z]{3}/);
	// Only the month is known: no day is invented.
	await expect(row(page, 3)).toHaveText(/Actividad pasada 3\s*[a-zé]+ de \d{4}/i);
	await open(page, `${sites.bare.url}/`);
	await expect(row(page, 1)).toContainText('Fecha por confirmar');
	await row(page, 1).click();
	await expect(shown(page).locator('.big-date')).toHaveText('Fecha por confirmar');
	await expect(shown(page).locator('figcaption')).toHaveCount(0);
});

test('a photo that does not load gives its place to the date', async ({ page }) => {
	await page.route('https://res.cloudinary.com/**', (route) => route.abort());
	await page.goto(`${sites.one.url}/`);
	await section(page).scrollIntoViewIfNeeded();
	await expect(shown(page).locator('[data-date]')).toBeVisible();
	await expect(shown(page).locator('[data-photo]')).toHaveCount(0);
});

test.describe('with motion on a wide screen', () => {
	test('the pointer that rests on a name, a click and the keyboard change the photo, inside the brackets', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await withGraphics(page);
		await open(page, `${sites.many.url}/`);
		await moving(page);
		await section(page).evaluate((el) => el.scrollIntoView());
		await page.waitForTimeout(300);
		const change = async (i: number) => {
			await expect(row(page, i)).toHaveAttribute('aria-expanded', 'true');
			await expect(shown(page)).toHaveCount(1, { timeout: 20_000 });
			await expect(shown(page)).toHaveAttribute('id', (await row(page, i).getAttribute('aria-controls'))!);
			await expect.poll(() => held(page), { timeout: 20_000 }).toBeLessThan(2);
		};
		await row(page, 1).hover();
		await change(1);
		await row(page, 4).click();
		await change(4);
		await page.keyboard.press('Shift+Tab');
		await change(3);
	});
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

	test('the chosen one opens under its own name and nothing scrolls sideways', async ({ page }) => {
		await withGraphics(page);
		await open(page, `${sites.many.url}/`);
		await moving(page);
		await row(page, 3).scrollIntoViewIfNeeded();
		await row(page, 3).tap();
		await expect(shown(page)).toHaveCount(1);
		await expect.poll(() => held(page), { timeout: 20_000 }).toBeLessThan(2);
		const [name, panel] = [(await row(page, 3).boundingBox())!, (await shown(page).boundingBox())!];
		expect(panel.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
		await expect(row(page, 3)).toBeInViewport();
		expect(await overflow(page)).toBe(0);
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
