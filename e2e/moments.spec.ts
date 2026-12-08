import { expect, test, type Page } from '@playwright/test';
import {
	newsItem,
	openRegistration,
	payload,
	structuredData,
	unlRegistration,
} from '../src/lib/admin-content/test-fixtures';
import {
	PIXEL,
	buildSite,
	serveDirectory,
	startMockAdmin,
	type MockAdmin,
	type StaticSite,
} from './support/admin-site';

// The hero's mini ticket and the ribbon's next activity, and the Novedades title that rises out of its masks. They need an
// admin with tickets and news, so the build is a real one against a mock. Each moment is quiet: nothing runs under
// reduced motion.
test.describe.configure({ mode: 'serial' });

const DAY = 86_400_000;
const day = (offset: number) => new Date(Date.now() - 5 * 3_600_000 + offset * DAY).toISOString().slice(0, 10);

const content = (admin: string) => {
	const base = payload();
	const event = (slug: string, title: string, offset: number, overrides: object) => ({
		...base.events[0],
		slug,
		title,
		date: day(offset),
		featured: false,
		linkUrl: null,
		linkLabel: null,
		photos: [],
		calendarUrl: null,
		structuredData: structuredData({ startDate: `${day(offset)}T15:00:00-05:00` }),
		...overrides,
	});
	return payload({
		events: [
			event('charla-abierta', 'Charla abierta', 20, {
				registration: openRegistration({
					capacity: 40,
					endpoint: `${admin}/api/public/events/charla-abierta/registrations`,
				}),
			}),
			event('hackathon-unl', 'Hackathon UNL', 30, {
				registration: unlRegistration({ url: `${admin}/inscripciones/hackathon-unl` }),
			}),
		],
		news: [newsItem({ cover: null }), newsItem({ slug: 'otra', title: 'Otra novedad', cover: null })],
	});
};

const open = async (page: Page, url: string) => {
	await page.route('https://res.cloudinary.com/**', (route) =>
		route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
	);
	await page.goto(url, { waitUntil: 'networkidle' });
};

test.describe('moments from the degree', () => {
	let admin: MockAdmin;
	let site: StaticSite;

	test.beforeAll(async () => {
		test.setTimeout(240_000);
		admin = await startMockAdmin({ content });
		const built = await buildSite('moments', { ADMIN_CONTENT_URL: `${admin.url}/api/public/content` });
		expect(built.exitCode, built.output).toBe(0);
		site = await serveDirectory(built.outDir);
	});

	test.afterAll(async () => {
		await Promise.all([site?.close(), admin?.close()]);
	});

	test.describe('next activity (hero and ribbon)', () => {
		test.use({ viewport: { width: 1440, height: 900 } });

		test('the mini ticket and the ribbon send to the nearest activity, whose ticket is on the page', async ({
			page,
		}) => {
			await open(page, `${site.url}/`);
			const mini = page.locator('#top .hero-mini');
			await expect(mini).toHaveAttribute('href', '#inscripciones-charla-abierta');
			await expect(mini).toContainText('Charla abierta');
			await expect(mini).toContainText('Con formulario');
			await expect(page.locator('#inscripciones-charla-abierta')).toHaveCount(1);
			const first = page.getByRole('region', { name: 'Avisos' }).getByRole('link').first();
			await expect(first).toHaveAttribute('href', '#inscripciones-charla-abierta');
			await expect(first).toHaveText(/^Próximo: Charla abierta · /);
			await mini.click();
			await expect(page).toHaveURL(/#inscripciones-charla-abierta$/);
		});

		test('there is no ping network and no round logo in the hero any more', async ({ page }) => {
			await open(page, `${site.url}/`);
			await expect(page.locator('[data-net], [data-hero-logo], .hero .iso-ghost')).toHaveCount(0);
		});
	});

	test.describe('the Novedades title', () => {
		test('reads «Lo último» and rises out of its masks as it comes into view', async ({ page }) => {
			await open(page, `${site.url}/`);
			await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
			const heading = page.getByRole('heading', { name: 'Lo último', level: 2 });
			const lines = heading.locator('.sh-line > span');
			await expect(lines).toHaveCount(2);
			const lift = (index: number) =>
				lines.nth(index).evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m42);
			// Below the fold, each line still waits under its mask.
			expect(await lift(0)).toBeGreaterThan(0);
			await heading.scrollIntoViewIfNeeded();
			await expect.poll(() => lift(1), { timeout: 4000 }).toBeCloseTo(0, 0);
			await expect(heading.locator('[data-decrypt], .dc')).toHaveCount(0);
		});

		test('with reduced motion the title is simply there', async ({ browser }) => {
			const context = await browser.newContext({ reducedMotion: 'reduce' });
			const page = await context.newPage();
			await open(page, `${site.url}/`);
			const heading = page.getByRole('heading', { name: 'Lo último', level: 2 });
			await heading.scrollIntoViewIfNeeded();
			await expect(heading).toBeVisible();
			for (const line of await heading.locator('.sh-line > span').all())
				await expect(line).toHaveCSS('transform', 'none');
			await context.close();
		});
	});
});
