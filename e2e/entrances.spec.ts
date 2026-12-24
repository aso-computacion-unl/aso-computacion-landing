import { expect, test, type Page } from '@playwright/test';

// The tickets and the forum's sign-in, label, categories and links wait for their entrance behind `html.motion`
// (global.css) and come in by editorial-motion.ts as they scroll into view; the news, board and ideas photos wait closed
// and open. Both halves are checked: the waiting state is real (it is what the entrance starts from) and every piece does
// arrive; without motion nothing waits.
const pieces = ['.tk-item', '.forum-in', '.forum-list > li'];
const photos = '.news-fig, .board-fig, .ideas-fig';
// Closed from the bottom; the browser may shorten the repeated zero offsets when it serialises the value.
const CLOSED = /^inset\(100% 0%( 0%){0,2}\)$/;

const opacities = (page: Page, selector: string) =>
	page.locator(selector).evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity));
const clips = (page: Page) =>
	page.locator(photos).evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).clipPath));

test.describe('editorial entrances', () => {
	test('wait out of sight while motion is pending', async ({ page }) => {
		// Hold the motion chunks back until the checks are done, so the page stays in its pre-motion state for them, and
		// stop the page's clock so the three-second fallback (src/layouts/Layout.astro) cannot reveal it meanwhile.
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => (release = resolve));
		await page.route(/\/_astro\/(gsap|ScrollTrigger|lenis)\./, async (route) => {
			await held;
			await route.continue().catch(() => {});
		});
		await page.clock.install();
		await page.clock.pauseAt(Date.now());
		await page.goto('/');
		try {
			await expect(page.locator('html')).toHaveClass(/\bmotion\b/);
			for (const selector of pieces) {
				if ((await page.locator(selector).count()) === 0) continue; // The news list is absent on a build without news.
				expect(new Set(await opacities(page, selector)), selector).toEqual(new Set(['0']));
			}
			// The news section is absent on a build without news; the board's photos are there.
			for (const clip of await clips(page)) expect(clip).toMatch(CLOSED);
		} finally {
			release();
		}
	});

	test('arrive when they scroll into view', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		await expect(page.locator('html')).toHaveAttribute('data-motion-ready', 'true');
		for (const selector of pieces) {
			const first = page.locator(selector).first();
			if ((await page.locator(selector).count()) === 0) continue;
			await first.scrollIntoViewIfNeeded();
			await expect(first, selector).toHaveCSS('opacity', '1', { timeout: 6000 });
		}
		if ((await page.locator(photos).count()) > 0) {
			await page.locator(photos).first().scrollIntoViewIfNeeded();
			await expect(page.locator(photos).first()).not.toHaveCSS('clip-path', CLOSED, { timeout: 6000 });
		}
	});

	test('are simply there under reduced motion', async ({ browser }) => {
		const context = await browser.newContext({ reducedMotion: 'reduce' });
		const page = await context.newPage();
		await page.goto('/');
		await expect(page.locator('html')).not.toHaveClass(/\bmotion\b/);
		for (const selector of pieces) {
			if ((await page.locator(selector).count()) === 0) continue;
			expect(new Set(await opacities(page, selector)), selector).toEqual(new Set(['1']));
		}
		for (const clip of await clips(page)) expect(clip).toBe('none');
		await context.close();
	});
});
