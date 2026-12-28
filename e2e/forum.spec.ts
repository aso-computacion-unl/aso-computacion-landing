import { expect, test } from '@playwright/test';
import { payload } from '../src/lib/admin-content/test-fixtures';
import { buildSite, serveDirectory, startMockAdmin, type MockAdmin, type StaticSite } from './support/admin-site';
import { blockingViolations, open } from './support/page';

// Foro: what it gives, a phone that shows how a question gets its answer (how it plays is in story.spec.ts) and the doors
// into it. The conversation is an example and the landing never answers or publishes: every way in goes to the forum on
// the admin.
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

test('the conversation is labelled as an example, and the words beside it say what it shows', async ({ page }) => {
	await open(page, `${site.url}/`);
	const section = page.locator('#foro');
	await expect(section.locator('.tag')).toHaveText(['Ejemplo']);
	await expect(section.locator('.phone')).toHaveAttribute('aria-hidden', 'true');
	await expect(section.getByRole('listitem')).toHaveText([
		/Pregunta lo que no entiendes\./,
		/Te responden otros estudiantes\./,
		/La mejor respuesta queda primero\./,
	]);
	await expect(section).toContainText('@unl.edu.ec');
});

test('every way in goes to the forum of the admin: the button and the three doors', async ({ page }) => {
	await open(page, `${site.url}/`);
	const hrefs = await page
		.locator('#foro a[href], .doors a[href]')
		.evaluateAll((links) => links.map((a) => a.getAttribute('href')));
	expect(hrefs).toEqual(Array(4).fill(`${admin.url}/foro`));
	await expect(page.locator('.doors').getByRole('heading', { level: 2 })).toHaveText('¿Con qué vienes?');
	await expect(page.locator(':is(#foro, .doors) :is(form, input, textarea)')).toHaveCount(0);
});

test('the ways in are reached from the keyboard alone, one after the other, with a focus ring', async ({ page }) => {
	await open(page, `${site.url}/`);
	const button = page.locator('#foro .btn-enter');
	await button.focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	for (const way of [button, ...(await page.locator('.doors a').all())]) {
		await expect(way).toBeFocused();
		await expect(way).toHaveCSS('outline-style', 'solid');
		await expect(way).toBeInViewport();
		await page.keyboard.press('Tab');
	}
});

test('speaks English on the English home', async ({ page }) => {
	await open(page, `${site.url}/en/`);
	const section = page.locator('#foro');
	await expect(section.locator('.tag')).toHaveText('Example');
	await expect(section.getByRole('link', { name: 'Go to the forum' })).toHaveAttribute('href', `${admin.url}/foro`);
	await expect(page.locator('.doors').getByRole('link', { name: /Find people/ })).toBeVisible();
});

test('without a known admin the demo stays and no link is broken', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('#foro .phone')).toHaveCount(1);
	await expect(page.locator('#foro .demo-steps li')).toHaveCount(3);
	await expect(page.locator('#foro a')).toHaveCount(0);
	await expect(page.locator('.doors')).toHaveCount(0);
});

test.describe('with reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('has no serious or critical axe violations', async ({ page }) => {
		await open(page, `${site.url}/`);
		for (const part of ['#foro', '.doors']) expect(await blockingViolations(page, part), part).toEqual([]);
	});
});
