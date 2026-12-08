import { expect, test } from '@playwright/test';
import { image, payload } from '../src/lib/admin-content/test-fixtures';
import {
	buildSite,
	PIXEL,
	serveDirectory,
	startMockAdmin,
	type MockAdmin,
	type StaticSite,
} from './support/admin-site';

// The admin accepts 2000 characters of pillar text. Pinned at 1440x900, such a pillar would run past the bottom of the
// viewport and fade out before its last lines came into view, so the Nosotros stage keeps its static layout and the page
// scrolls through every line (stageFits in src/scripts/editorial.ts). A real build against a mock admin, with motion on.
test.describe.configure({ mode: 'serial' });
test.use({ viewport: { width: 1440, height: 900 } });

const LONG = 'Representamos a cada estudiante de Computación ante la carrera, la facultad y la universidad. '
	.repeat(22)
	.slice(0, 2000)
	.trim();

test.describe('a Nosotros pillar too long to pin', () => {
	let admin: MockAdmin;
	let site: StaticSite;

	test.beforeAll(async () => {
		test.setTimeout(240_000);
		admin = await startMockAdmin({
			content: payload({
				pillars: [
					{ word: 'VOZ', title: 'Representamos', text: LONG, image: image() },
					{ word: 'RED', title: 'Conectamos', text: 'Texto corto.', image: null },
				],
			}),
		});
		const built = await buildSite('nosotros-fit', { ADMIN_CONTENT_URL: `${admin.url}/api/public/content` });
		expect(built.exitCode, built.output).toBe(0);
		// A rejected payload would build the fallback and its short demo pillars, which do pin.
		expect(built.output).not.toMatch(/fell back/);
		site = await serveDirectory(built.outDir);
	});

	test.afterAll(async () => {
		await site?.close();
		await admin?.close();
	});

	test('keeps the static layout, every line of each pillar readable', async ({ page }) => {
		await page.route('https://res.cloudinary.com/**', (route) =>
			route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
		);
		await page.goto(`${site.url}/`, { waitUntil: 'networkidle' });
		await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
		await page.evaluate(() => document.fonts.ready);
		const section = page.locator('#nosotros');
		await expect(section).not.toHaveClass(/\bis-pin\b/);
		await expect(section.locator('.pin-spacer')).toHaveCount(0);
		const texts = section.locator('[data-us-item] .us-text');
		await expect(texts).toHaveCount(2);
		await expect(texts.first()).toHaveText(LONG);
		// The long pillar alone is taller than the room below the pin line: pinned, its end would never show.
		expect((await texts.first().boundingBox())!.height).toBeGreaterThan(900 * 0.85);

		for (const text of await texts.all()) {
			const { top, bottom } = await text.evaluate((node) => {
				const box = node.getBoundingClientRect();
				return { top: box.top + scrollY, bottom: box.bottom + scrollY };
			});
			// Its first line, then its last one: each in the viewport, in place (the page scrolls past it) and opaque.
			for (const [at, edge] of [
				[top - 100, 'top'],
				[bottom - 900 + 100, 'bottom'],
			] as const) {
				await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), at);
				await page.waitForTimeout(300);
				const seen = await text.evaluate((node, side) => {
					const box = node.getBoundingClientRect();
					let opacity = 1;
					for (let element: Element | null = node; element; element = element.parentElement)
						opacity *= Number(getComputedStyle(element).opacity);
					return { top: box.top + scrollY, edge: box[side], opacity };
				}, edge);
				expect(seen.top).toBeCloseTo(top, 0);
				expect(seen.edge).toBeGreaterThanOrEqual(0);
				expect(seen.edge).toBeLessThanOrEqual(900);
				expect(seen.opacity).toBe(1);
			}
		}
	});
});
