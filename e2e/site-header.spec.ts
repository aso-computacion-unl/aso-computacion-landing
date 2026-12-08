import { expect, test } from '@playwright/test';

// The header pill: below 1024 px the links fold into a menu that closes like any popup (a link, Escape, a click outside),
// and on the home page the section on screen is marked in the track and the menu alike.

test.describe('site header', () => {
	test('the menu closes with Escape and with a click outside', async ({ page }) => {
		await page.setViewportSize({ width: 800, height: 900 });
		await page.goto('/');
		const menu = page.locator('[data-site-menu]');
		const summary = menu.locator('summary');

		await summary.click();
		await expect(menu).toHaveAttribute('open', '');
		await page.keyboard.press('Escape');
		await expect(menu).not.toHaveAttribute('open');
		await expect(summary).toBeFocused();

		await summary.click();
		await expect(menu).toHaveAttribute('open', '');
		await page.mouse.click(400, 700);
		await expect(menu).not.toHaveAttribute('open');
	});

	test('the open menu fits a short landscape screen and scrolls to its last link', async ({ page }) => {
		await page.setViewportSize({ width: 640, height: 320 });
		await page.goto('/');
		await page.locator('[data-site-menu] summary').click();
		const list = page.locator('[data-site-menu] ul');
		const fit = await list.evaluate((el) => ({
			bottom: el.getBoundingClientRect().bottom,
			viewport: window.innerHeight,
			scrolls: el.scrollHeight > el.clientHeight,
			overflow: getComputedStyle(el).overflowY,
		}));
		expect(fit.bottom).toBeLessThanOrEqual(fit.viewport);
		if (fit.scrolls) expect(['auto', 'scroll']).toContain(fit.overflow);
		const last = list.locator('a').last();
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport();
	});

	test('the section on screen is marked in the track and in the menu', async ({ page }) => {
		await page.goto('/');
		await page.locator('#foro').evaluate((section) => section.scrollIntoView({ block: 'center' }));
		await expect(page.locator('.site-track a[href="#foro"]')).toHaveAttribute('aria-current', 'location');
		await expect(page.locator('[data-site-menu] a[href="#foro"]')).toHaveAttribute('aria-current', 'location');
	});
});
