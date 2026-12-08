import { expect, test, type Page } from '@playwright/test';

// The inner pages in the 05 style (S10) on the build served by `astro preview` (the committed fallback, which has no
// news): the news page's empty state. The news list and the posts need news, so they build their own site in
// inner-pages-news.spec.ts.
test.use({ reducedMotion: 'reduce' });

const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const width of [1440, 1024, 390, 320]) {
	test(`the inner pages have no horizontal overflow at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/novedades/', '/en/novedades/', '/privacidad/', '/en/privacidad/', '/no-existe/']) {
			await page.goto(path, { waitUntil: 'networkidle' });
			await page.evaluate(() => document.fonts.ready);
			expect(await overflow(page), `${path} scrolls sideways`).toBe(0);
		}
	});
}

test.describe('news page with nothing published', () => {
	for (const [path, copy, home] of [
		['/novedades/', 'Todavía no publicamos novedades', '/'],
		['/en/novedades/', 'We have not published any news yet', '/en/'],
	] as const) {
		test(`${path} shows the small dashed empty state with its two ways out`, async ({ page }) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await page.goto(path);
			await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
			const empty = page.locator('[data-news-empty]');
			await expect(empty).toContainText(copy);
			await expect(empty.locator(`a[href="${home}#redes"]`)).toBeVisible();
			await expect(empty.locator(`a[href="${home}"]`)).toBeVisible();
			const box = empty.locator('[data-news-empty-box]');
			await expect(box).toHaveCSS('border-top-style', 'dashed');
			// Small: a note, not a page-wide panel.
			expect((await box.boundingBox())!.height).toBeLessThan(320);
			await expect(page.locator('header nav a[aria-current="page"]').first()).toHaveAttribute(
				'href',
				path.replace(/\/$/, ''),
			);
		});
	}
});
