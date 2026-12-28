import { expect, test } from '@playwright/test';
import { overflow } from './support/page';

// The home on the build served by `astro preview` (the committed fallback): its order, its ways around and its sizes.
test.use({ reducedMotion: 'reduce' });

test('the sections come in the approved order, in both languages', async ({ page }) => {
	for (const path of ['/', '/en/']) {
		await page.goto(path);
		// The photos of student life have no link to them, so no id: they go by the id of their title.
		const ids = await page
			.locator('main > section')
			.evaluateAll((sections) => sections.map((section) => section.id || section.getAttribute('aria-labelledby')));
		// The fallback has no news, no sponsors and no known forum: those, and the doors of the forum, leave no trace.
		expect(ids).toEqual([
			'top',
			'inscripciones',
			'foro',
			'life-title',
			'actividades',
			'nosotros',
			'directiva',
			'faq',
			'redes',
		]);
	}
});

test('the header and the footer reach every section that is on the page, and the policy', async ({ page }) => {
	await page.goto('/');
	const hrefs = (scope: string) =>
		page.locator(`${scope} nav a`).evaluateAll((links) => links.map((a) => a.getAttribute('href')));
	expect(await hrefs('[data-site-nav]')).toEqual(['#inscripciones', '#foro', '/novedades', '#directiva']);
	expect(await hrefs('footer')).toEqual([
		'#inscripciones',
		'#foro',
		'#actividades',
		'/novedades',
		'#faq',
		'/privacidad',
	]);
});

test('the header takes the ground of the section under it and stays on top', async ({ page }) => {
	await page.goto('/');
	const nav = page.locator('[data-site-nav]');
	for (const id of ['inscripciones', 'foro', 'actividades', 'faq']) {
		const section = page.locator(`#${id}`);
		await section.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 40));
		await expect(nav).toHaveAttribute('data-ground', (await section.getAttribute('data-ground'))!);
		await expect(nav).toBeInViewport({ ratio: 1 });
	}
});

test('on a phone the header fits without a menu and keeps what people come for', async ({ page }) => {
	for (const width of [320, 390]) {
		await page.setViewportSize({ width, height: 700 });
		await page.goto('/');
		const nav = page.locator('[data-site-nav]');
		for (const href of ['#inscripciones', '#foro']) await expect(nav.locator(`nav a[href="${href}"]`)).toBeInViewport();
		await expect(nav.locator('a[hreflang]')).toBeInViewport({ ratio: 1 });
		expect(await overflow(page)).toBe(0);
	}
});

for (const [width, height] of [
	[1870, 917],
	[1440, 900],
	[390, 844],
	[320, 568],
]) {
	test.describe(`at ${width}x${height}`, () => {
		test.use({ viewport: { width, height } });

		test('the headline and the two ways in are on the first screen', async ({ page }) => {
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			await expect(page.locator('h1')).toBeInViewport({ ratio: 1 });
			for (const action of await page.locator('.hero-actions a').all())
				await expect(action).toBeInViewport({ ratio: 1 });
		});

		test('nothing scrolls sideways and no title splits a word', async ({ page }) => {
			for (const path of ['/', '/en/']) {
				await page.goto(path);
				await page.evaluate(() => document.fonts.ready);
				expect(await overflow(page), path).toBe(0);
				// With breaking inside words turned off, a title whose longest word does not fit would stick out of its box.
				const split = await page.locator('main :is(h1, h2, h3, .big, .poster-name)').evaluateAll((titles) =>
					titles
						.filter((title) => {
							(title as HTMLElement).style.overflowWrap = 'normal';
							return title.clientWidth > 0 && title.scrollWidth > title.clientWidth + 1;
						})
						.map((title) => title.textContent?.trim()),
				);
				expect(split, path).toEqual([]);
			}
		});

		test('every visible link and button is a 44 px target, except the ones inside a line of text', async ({ page }) => {
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			const small = await page.locator('a:visible, button:visible, summary:visible').evaluateAll((controls) =>
				controls
					.filter((control) => !control.closest('.skip') && getComputedStyle(control).display !== 'inline')
					.map((control) => {
						const { width: w, height: h } = control.getBoundingClientRect();
						return { name: control.textContent?.trim().slice(0, 30), w: Math.round(w), h: Math.round(h) };
					})
					.filter(({ w, h }) => w < 44 || h < 44),
			);
			expect(small).toEqual([]);
		});
	});
}
