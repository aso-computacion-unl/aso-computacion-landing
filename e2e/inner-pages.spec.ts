import { expect, test, type Page } from '@playwright/test';

// The inner pages in the 05 style (S10) on the build served by `astro preview` (the committed fallback, which has no
// news): the news page's empty state, the privacy policy with its numbered index, and the bilingual 404. The news list
// and the posts need news, so they build their own site in inner-pages-news.spec.ts.
test.use({ reducedMotion: 'reduce' });

const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const inView = (page: Page, selector: string) =>
	page.locator(selector).evaluate((element) => {
		const rect = element.getBoundingClientRect();
		return rect.top >= 0 && rect.bottom <= window.innerHeight && rect.height > 0;
	});

for (const width of [1440, 1024, 768, 390, 320]) {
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
			// No newest date to show: the strip has no tab.
			await expect(page.locator('main .page-strip > p')).toHaveCount(1);
			await expect(page.locator('header nav a[aria-current="page"]').first()).toHaveAttribute(
				'href',
				path.replace(/\/$/, ''),
			);
		});
	}
});

test.describe('privacy policy', () => {
	test('a numbered index lists every section and each link jumps to its section', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/privacidad/');
		const index = page.getByRole('navigation', { name: 'Índice' });
		const links = index.getByRole('link');
		const ids = await page
			.locator('main section[aria-labelledby]')
			.evaluateAll((sections) => sections.map((section) => section.getAttribute('aria-labelledby')));
		expect(ids.length).toBe(9);
		await expect(links).toHaveCount(ids.length);
		for (const [i, id] of ids.entries()) {
			const link = links.nth(i);
			await expect(link).toHaveAttribute('href', `#${id}`);
			await expect(link).toContainText(String(i + 1).padStart(2, '0'));
		}
		for (const id of ['datos', 'derechos', 'contacto']) {
			await index.locator(`a[href="#${id}"]`).click();
			await expect(page).toHaveURL(new RegExp(`#${id}$`));
			await expect(page.locator(`#${id}`)).toBeInViewport();
		}
	});

	test('the index marks the section in view and stays beside the text on a wide screen', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/privacidad/');
		const index = page.getByRole('navigation', { name: 'Índice' });
		for (const id of ['finalidad', 'cookies', 'derechos']) {
			await page.locator(`#${id}`).evaluate((heading) => heading.scrollIntoView({ block: 'start' }));
			await expect(index.locator(`a[href="#${id}"]`)).toHaveAttribute('aria-current', 'true');
			await expect(index.locator('a[aria-current]')).toHaveCount(1);
			expect(await inView(page, 'main nav[aria-labelledby]')).toBe(true);
		}
		// At the end of the page the last section is the one in view, even if it never reaches the top.
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await expect(index.locator('a[href="#contacto"]')).toHaveAttribute('aria-current', 'true');
	});

	test('the English policy has the same index, and on a phone the index comes before the text', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 800 });
		await page.goto('/en/privacidad/');
		const index = page.getByRole('navigation', { name: 'Contents' });
		await expect(index.getByRole('link')).toHaveCount(9);
		const indexBox = (await index.boundingBox())!;
		const firstSection = (await page.locator('main section[aria-labelledby]').first().boundingBox())!;
		expect(indexBox.y + indexBox.height).toBeLessThanOrEqual(firstSection.y);
	});
});

test.describe('404', () => {
	test('shows the Spanish and the English block, each with its way home, under the site header', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		const response = await page.goto('/no-existe/');
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
		const spanish = page.getByRole('heading', { level: 1, name: 'No encontramos esa página' });
		await expect(spanish).toBeVisible();
		const english = page.locator('main [lang="en"]').filter({ has: page.getByRole('heading') });
		await expect(english.getByRole('heading', { level: 2, name: 'We could not find that page' })).toBeVisible();
		await expect(page.locator('main').getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
		await expect(english.getByRole('link', { name: 'Back to the English home' })).toHaveAttribute('href', '/en/');

		// The English block is its own row below a dashed rule; the giant 404 sits beside the Spanish block.
		const [spanishBox, englishBox] = [(await spanish.boundingBox())!, (await english.boundingBox())!];
		expect(englishBox.y).toBeGreaterThan(spanishBox.y + spanishBox.height);
		await expect(english).toHaveCSS('border-top-style', 'dashed');
		const numeral = (await page.locator('[data-not-found-numeral]').boundingBox())!;
		expect(numeral.x + numeral.width).toBeLessThanOrEqual(spanishBox.x);
		expect(numeral.y + numeral.height).toBeGreaterThan(spanishBox.y);

		// The site's pill header (its language switch goes to the English home) and the home's footer.
		await expect(page.locator('[data-site-top]')).toHaveCount(1);
		await expect(page.locator('[data-site-top] a[hreflang="en"]').first()).toHaveAttribute('href', '/en/');
		await expect(page.getByRole('contentinfo')).toBeVisible();

		// Reduced motion holds the cursor still.
		const running = await page.evaluate(
			() => document.getAnimations().filter((animation) => animation.playState === 'running').length,
		);
		expect(running).toBe(0);
	});
});

// 05's primary buttons lean toward a fine pointer (editorial-motion.ts `magnets`). The pages use the `.ink-btn` buttons.
test.describe('buttons lean toward the pointer', () => {
	test.use({ reducedMotion: 'no-preference' });

	test('the 404 home button moves toward a pointer resting near its edge', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/no-existe/', { waitUntil: 'networkidle' });
		const button = page.locator('main a.ink-btn[href="/"]');
		await expect(button).toBeVisible();
		const box = (await button.boundingBox())!;
		await page.mouse.move(box.x + box.width - 4, box.y + box.height - 4, { steps: 8 });
		await expect
			.poll(() => button.evaluate((element) => getComputedStyle(element).transform), { timeout: 4000 })
			.not.toBe('none');
	});
});
