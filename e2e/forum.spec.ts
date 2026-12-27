import { devices, expect, test, type Page } from '@playwright/test';
import { payload } from '../src/lib/admin-content/test-fixtures';
import { buildSite, serveDirectory, startMockAdmin, type MockAdmin, type StaticSite } from './support/admin-site';
import { blockingViolations, moving, open, withGraphics } from './support/page';

// Foro: three sentences, one exchange open at a time and the brackets around it. The exchanges are examples and the
// landing never answers or publishes: every way in goes to the forum on the admin.
test.describe.configure({ mode: 'serial', timeout: 90_000 });

let admin: MockAdmin;
let site: StaticSite;

test.beforeAll(async () => {
	test.setTimeout(120_000);
	admin = await startMockAdmin({ content: payload() });
	const built = await buildSite('forum', { ADMIN_CONTENT_URL: `${admin.url}/api/public/content` });
	expect(built.exitCode, built.output).toBe(0);
	site = await serveDirectory(built.outDir);
});
test.afterAll(async () => {
	await site?.close();
	await admin?.close();
});

const voice = (page: Page, index: number) => page.locator('#foro .voices > li').nth(index);
const button = (page: Page, index: number) => voice(page, index).getByRole('button');

async function onlyOpen(page: Page, index: number) {
	for (const i of [0, 1, 2]) {
		await expect(button(page, i)).toHaveAttribute('aria-expanded', String(i === index));
		if (i === index) await expect(voice(page, i).locator('.voice-open')).toBeVisible();
		else await expect(voice(page, i).locator('.voice-open')).toBeHidden();
	}
	// The brackets are on the open one: its sentence and its exchange. They slide there, slowly without a graphics card.
	await expect
		.poll(
			async () => {
				const held = (await voice(page, index).locator('.voice').boundingBox())!;
				const pair = (await page.locator('[data-pair="forum"]').boundingBox())!;
				return Math.max(...(['x', 'y', 'width', 'height'] as const).map((side) => Math.abs(held[side] - pair[side])));
			},
			{ timeout: 20_000 },
		)
		.toBeLessThan(2);
}

test('opens one exchange at a time with the mouse', async ({ page }) => {
	await withGraphics(page);
	await open(page, `${site.url}/`);
	await moving(page);
	await page.locator('#foro').scrollIntoViewIfNeeded();
	await onlyOpen(page, 0);
	for (const index of [2, 1, 0]) {
		await button(page, index).click();
		await onlyOpen(page, index);
		await expect(button(page, index)).toBeInViewport();
	}
});

test('opens from the keyboard alone', async ({ page }) => {
	await withGraphics(page);
	await open(page, `${site.url}/`);
	await moving(page);
	await button(page, 0).focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await expect(button(page, 0)).toBeFocused();
	await expect(button(page, 0)).toHaveCSS('outline-style', 'solid');
	await button(page, 1).focus();
	await page.keyboard.press('Enter');
	await onlyOpen(page, 1);
	await button(page, 2).focus();
	await page.keyboard.press('Space');
	await onlyOpen(page, 2);
});

test.describe('on a phone', () => {
	const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
	test.use(phone);

	test('opens by touch and keeps the sentence under the finger', async ({ page }) => {
		await withGraphics(page);
		await open(page, `${site.url}/`);
		await moving(page);
		await button(page, 2).scrollIntoViewIfNeeded();
		await button(page, 2).tap();
		await onlyOpen(page, 2);
		await expect(button(page, 2)).toBeInViewport();
	});
});

test('every exchange is labelled as an example and every way in goes to the forum of the admin', async ({ page }) => {
	await open(page, `${site.url}/`);
	const section = page.locator('#foro');
	await expect(section.locator('.exchange .tag')).toHaveText(['Ejemplo', 'Ejemplo', 'Ejemplo']);
	const hrefs = await section.locator('a[href]').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
	expect(hrefs.length).toBeGreaterThan(3);
	expect(new Set(hrefs)).toEqual(new Set([`${admin.url}/foro`]));
	await expect(section.locator('form, input, textarea')).toHaveCount(0);
});

test('speaks English on the English home', async ({ page }) => {
	await open(page, `${site.url}/en/`);
	const section = page.locator('#foro');
	await expect(section.locator('.exchange .tag').first()).toHaveText('Example');
	await expect(section.getByRole('link', { name: 'Go to the forum' })).toHaveAttribute('href', `${admin.url}/foro`);
	await expect(section.getByRole('link', { name: 'Ask your own' }).first()).toBeVisible();
});

test('without a known admin the examples stay and no link is broken', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('#foro .voices > li')).toHaveCount(3);
	await expect(page.locator('#foro a')).toHaveCount(0);
});

test.describe('with reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('opens at once, with no serious or critical axe violations in any exchange', async ({ page }) => {
		await open(page, `${site.url}/`);
		for (const index of [0, 1, 2]) {
			await button(page, index).click();
			await onlyOpen(page, index);
			expect(await blockingViolations(page, '#foro')).toEqual([]);
		}
	});
});
