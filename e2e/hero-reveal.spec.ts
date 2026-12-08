import { expect, test } from '@playwright/test';

// The motion libraries are separate chunks; on a slow connection they arrive late. The hero must not stay invisible
// meanwhile (src/layouts/Layout.astro gives up after three seconds), and a late start must not hide it again, while the
// moments below the hero (scroll triggers, the footer's wordmark) still start.
test.describe('hero reveal fallback', () => {
	test('shows the headline after three seconds without motion; motion arriving late keeps it and starts the rest', async ({
		page,
	}) => {
		await page.route(/\/_astro\/(gsap|ScrollTrigger|lenis)\./, async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 4500));
			await route.continue();
		});
		const html = page.locator('html');
		const lines = page.locator('.hero .hero-line > span');
		const frame = page.locator('.hero .hero-frame');
		const actions = page.locator('.hero .hero-cta');
		// The page's clock stands still until the pre-reveal state is checked, so a slow `load` cannot let the three-second
		// fallback fire first. Then the fallback is run on purpose and time flows again for the late libraries.
		await page.clock.install();
		await page.clock.pauseAt(Date.now());
		await page.goto('/');
		await expect(html).toHaveClass(/\bmotion\b/);
		await expect(lines.first()).toBeHidden();
		await expect(frame).toBeHidden();

		// Before the fallback it is hidden, afterwards it is not: the fallback's own timing is pinned by the unit test.
		await page.clock.runFor(3000);
		await page.clock.resume();
		await expect(html).not.toHaveClass(/\bmotion\b/);
		// The intro's curtain goes with the fallback, and the late start does not bring it back.
		await expect(page.locator('[data-intro]')).toBeHidden();
		await expect(lines).toHaveCount(3);
		for (const line of await lines.all()) await expect(line).toBeVisible();
		await expect(frame).toBeVisible();
		await expect(actions).toHaveCSS('opacity', '1');

		// The libraries land at about 4.5 s: nothing may hide, move or restart the hero...
		await expect(html).toHaveAttribute('data-motion-ready', 'true', { timeout: 8000 });
		await page.waitForTimeout(1500);
		await expect(html).not.toHaveClass(/\bmotion\b/);
		for (const line of await lines.all()) {
			await expect(line).toBeVisible();
			await expect(line).toHaveCSS('transform', 'none');
		}
		await expect(frame).toHaveCSS('clip-path', 'none');
		await expect(actions).toHaveCSS('opacity', '1');
		await expect(html).not.toHaveClass(/\bis-intro\b/);
		await expect(page.locator('[data-intro]')).toHaveCount(0);

		// ...but the rest of the choreography did start: scroll triggers exist and the letters of the footer's wordmark wait
		// at their start pose, below the line they rise into.
		expect(Number(await html.getAttribute('data-scroll-triggers'))).toBeGreaterThan(0);
		await expect(page.locator('[data-foot-word] .foot-ch').first()).not.toHaveCSS('transform', 'none');
	});
});
