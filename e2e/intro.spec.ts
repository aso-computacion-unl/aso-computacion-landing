import { expect, test } from '@playwright/test';

// The intro (05 · Blanco y tinta): a navy curtain where the years count from the founding to today beside the wordmark,
// then it lifts and the hero's entrance plays. Once per session, only with motion, never for a #section, gone before the
// layout's three-second reveal fallback, and it never stands between the visitor and the page: pointers go through it and
// any key lifts it at once.

const curtain = '[data-intro]';

test.describe('with motion', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('plays once per session, ends before the reveal fallback and hands over to the hero', async ({ page }) => {
		await page.goto('/', { waitUntil: 'commit' });
		await expect(page.locator('html')).toHaveClass(/\bis-intro\b/);
		await expect(page.locator(curtain)).toBeVisible();
		await page.waitForFunction(() => !document.documentElement.classList.contains('is-intro'), null, {
			timeout: 5000,
		});
		// Measured from the start of the navigation, like the fallback's three seconds.
		expect(await page.evaluate(() => performance.now())).toBeLessThan(3300);
		await expect(page.locator(curtain)).toHaveCount(0);
		const lines = page.locator('.hero .hero-line > span');
		for (const line of await lines.all()) await expect(line).toHaveCSS('transform', /none|matrix\(1, 0, 0, 1, 0, 0\)/);

		await page.reload();
		await page.waitForTimeout(800);
		await expect(page.locator('html')).not.toHaveClass(/\bis-intro\b/);
		await expect(page.locator(curtain)).toBeHidden();
	});

	test('counts up to this year beside the wordmark', async ({ page }) => {
		await page.goto('/', { waitUntil: 'commit' });
		const count = page.locator('[data-intro-count]');
		await expect(count).toHaveText(String(new Date().getFullYear()), { timeout: 3000 });
		await expect(page.locator('.intro-mark')).toHaveText(/ASO\s*Computación/);
	});

	test('any key lifts it at once', async ({ page }) => {
		await page.goto('/', { waitUntil: 'commit' });
		await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
		test.skip(!(await page.locator(curtain).isVisible()), 'the intro ended before the key could be pressed');
		const pressed = await page.evaluate(() => performance.now());
		await page.keyboard.press('Space');
		await page.waitForFunction(() => !document.documentElement.classList.contains('is-intro'));
		expect((await page.evaluate(() => performance.now())) - pressed).toBeLessThan(800);
	});

	test('lets a click through to the page', async ({ page }) => {
		await page.goto('/', { waitUntil: 'commit' });
		await expect(page.locator(curtain)).toBeVisible();
		await page.locator('header .site-track a[href="#foro"]').click();
		await expect(page).toHaveURL(/#foro$/);
	});

	test('does not play for a visit that comes for a section', async ({ page }) => {
		await page.goto('/#foro', { waitUntil: 'commit' });
		await page.waitForTimeout(500);
		await expect(page.locator('html')).not.toHaveClass(/\bis-intro\b/);
		await expect(page.locator(curtain)).toBeHidden();
	});
});

test.describe('with reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('never plays', async ({ page }) => {
		await page.goto('/', { waitUntil: 'commit' });
		await page.waitForTimeout(500);
		await expect(page.locator('html')).not.toHaveClass(/\bis-intro\b/);
		await expect(page.locator(curtain)).toBeHidden();
		await expect(page.locator('.hero .hero-line > span').first()).toBeVisible();
	});
});
