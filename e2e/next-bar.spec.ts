import { expect, test, type Page } from '@playwright/test';

// The floating bar with the next activity (05 · Blanco y tinta): it points to the same ticket as the hero's mini ticket,
// shows once the hero has scrolled away, and hides while that ticket or the footer is on screen and wherever it would
// cover the element that has focus. It works the same with reduced motion (it simply appears) and never shows without JS.

const bar = (page: Page) => page.locator('[data-next-bar]');

// Puts the top of `selector` 100px under the top of the window.
const scrollTo = (page: Page, selector: string) =>
	page.evaluate((target) => {
		const element = document.querySelector(target)!;
		window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 100, behavior: 'instant' });
	}, selector);

for (const [label, reducedMotion] of [
	['with motion', 'no-preference'],
	['with reduced motion', 'reduce'],
] as const) {
	test.describe(label, () => {
		test.use({ reducedMotion, viewport: { width: 1440, height: 900 } });

		test('shows after the hero and hides by its ticket and by the footer', async ({ page }) => {
			await page.addInitScript(() => sessionStorage.setItem('aso-intro', '1'));
			await page.goto('/');
			test.skip((await bar(page).count()) === 0, 'the build has no upcoming activities');
			const href = await page.locator('#top .hero-mini').getAttribute('href');
			await expect(bar(page)).toHaveAttribute('href', href!);
			await expect(bar(page)).toBeHidden();

			await scrollTo(page, '#faq');
			await expect(bar(page)).toBeVisible();
			await expect(bar(page)).toContainText(await page.locator('#top .hero-mini strong').innerText());
			const box = (await bar(page).boundingBox())!;
			expect(box.height).toBeGreaterThanOrEqual(44);

			await scrollTo(page, href!);
			await expect(bar(page)).toBeHidden();

			await scrollTo(page, 'body > footer');
			await expect(bar(page)).toBeHidden();
		});
	});
}

test('never covers the element that has focus', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.addInitScript(() => sessionStorage.setItem('aso-intro', '1'));
	await page.goto('/');
	test.skip((await bar(page).count()) === 0, 'the build has no upcoming activities');
	const link = page.locator('#faq .faq-after a');
	// The link sits at the bottom of the window, where the bar shows.
	await link.evaluate((node) => {
		const box = node.getBoundingClientRect();
		window.scrollTo({ top: box.bottom + window.scrollY - window.innerHeight + 24, behavior: 'instant' });
	});
	await expect(bar(page)).toBeVisible();
	await link.evaluate((node: HTMLElement) => node.focus({ preventScroll: true }));
	await expect(bar(page)).toBeHidden();
	await link.evaluate((node: HTMLElement) => node.blur());
	await expect(bar(page)).toBeVisible();
});

test.describe('on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('spans the window inside its edges', async ({ page }) => {
		await page.addInitScript(() => sessionStorage.setItem('aso-intro', '1'));
		await page.goto('/');
		test.skip((await bar(page).count()) === 0, 'the build has no upcoming activities');
		await scrollTo(page, '#faq');
		await expect(bar(page)).toBeVisible();
		const box = (await bar(page).boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(390);
		expect(box.width).toBeGreaterThan(300);
	});
});

test.describe('without JS', () => {
	test.use({ javaScriptEnabled: false });

	test('never shows', async ({ page }) => {
		await page.goto('/');
		await scrollTo(page, '#faq').catch(() => {});
		await expect(bar(page)).toBeHidden();
	});
});
