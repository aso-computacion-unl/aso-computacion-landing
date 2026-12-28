import { expect, test, type Page } from '@playwright/test';
import { blockingViolations, overflow } from './support/page';

// Platform audit of the landing (the home and its pages), on the build served by `astro preview`: the cases the
// feature specs do not cover together. Responsive at the four widths, keyboard and focus, reduced motion, the 404, the
// console, and the links that leave the page. The hostile-content cases (very long titles, empty lists, broken images,
// seats failing) build their own site in audit-landing-content.spec.ts.

const WIDTHS = [320, 390, 768, 1440];
const PAGES = ['/', '/en/', '/novedades/', '/en/novedades/'];

// Console errors, page errors and failed requests of one visit. Third-party hosts are blocked in the specs, so a
// failure on them is not the landing's.
function watch(page: Page) {
	const problems: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') problems.push(`console: ${message.text()}`);
	});
	page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
	page.on('requestfailed', (request) => {
		const { hostname } = new URL(request.url());
		if (hostname === '127.0.0.1' || hostname === 'localhost') problems.push(`failed: ${request.url()}`);
	});
	return problems;
}

for (const width of WIDTHS) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 800 } });

		for (const path of PAGES) {
			test(`${path} has no horizontal overflow`, async ({ page }) => {
				await page.goto(path, { waitUntil: 'networkidle' });
				await page.evaluate(() => document.fonts.ready);
				expect(await overflow(page)).toBe(0);
			});
		}
	});
}

test.describe('a phone of 320px', () => {
	test.use({ viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' });
	test('the home has no serious or critical axe violations', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		expect(await blockingViolations(page)).toEqual([]);
	});
});

test.describe('404', () => {
	test('answers 404 with a page that says where to go, in both languages, and nothing overflows at 320px', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 320, height: 700 });
		const response = await page.goto('/no-such-page/');
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await expect(page.getByRole('main').getByRole('link', { name: /Volver|inicio/i })).toHaveAttribute('href', '/');
		await expect(page.locator('main a[href="/en/"]')).toBeVisible();
		expect(await overflow(page)).toBe(0);
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
	});

	test('has no serious or critical axe violations', async ({ page }) => {
		await page.goto('/no-such-page/', { waitUntil: 'networkidle' });
		expect(await blockingViolations(page)).toEqual([]);
	});
});

test.describe('console', () => {
	for (const path of PAGES) {
		test(`${path} logs no errors and fails no request`, async ({ page }) => {
			const problems = watch(page);
			await page.goto(path, { waitUntil: 'networkidle' });
			await page.mouse.wheel(0, 4000);
			await page.waitForTimeout(400);
			expect(problems).toEqual([]);
		});
	}
});

test.describe('keyboard', () => {
	test('the first Tab stop is a skip link to the content, and Enter moves focus there', async ({ page }) => {
		await page.goto('/');
		await page.keyboard.press('Tab');
		const skip = page.locator(':focus');
		await expect(skip).toHaveAttribute('href', '#contenido');
		await expect(skip).toBeVisible();
		await page.keyboard.press('Enter');
		await expect(page).toHaveURL(/#contenido$/);
		await expect(page.locator('#contenido')).toBeVisible();
	});

	test('every Tab stop of the home shows a focus indicator and nothing traps the keyboard', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		const stops: string[] = [];
		const bad: string[] = [];
		for (let i = 0; i < 160; i += 1) {
			await page.keyboard.press('Tab');
			const info = await page.evaluate(() => {
				const el = document.activeElement as HTMLElement | null;
				if (!el || el === document.body) return { end: true } as const;
				const style = getComputedStyle(el);
				const rect = el.getBoundingClientRect();
				const ring =
					(style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) ||
					(style.boxShadow !== 'none' && style.boxShadow !== '');
				return {
					end: false,
					label: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}`,
					ring,
					visible: rect.width > 0 && rect.height > 0,
				} as const;
			});
			if (info.end) break;
			stops.push(info.label);
			if (!info.visible) bad.push(`invisible: ${info.label}`);
			if (!info.ring) bad.push(`no ring: ${info.label}`);
		}
		expect(bad).toEqual([]);
		expect(stops.length).toBeGreaterThan(20);
		expect(stops.length).toBeLessThan(160);
	});
});

test.describe('links', () => {
	test('every in-page anchor of the home points to an element that exists', async ({ page }) => {
		await page.goto('/');
		const missing = await page.evaluate(() =>
			[...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
				.map((a) => a.getAttribute('href') ?? '')
				.filter((href) => href.length > 1 && !document.getElementById(decodeURIComponent(href.slice(1)))),
		);
		expect(missing).toEqual([]);
	});

	test('every link that opens a new tab has rel noopener, and every link has a name', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		const result = await page.evaluate(() => {
			const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')];
			return {
				unsafe: links.filter((a) => a.target === '_blank' && !/noopener/.test(a.rel)).map((a) => a.href),
				nameless: links
					.filter((a) => !(a.getAttribute('aria-label') || a.textContent?.trim() || a.querySelector('img[alt]')))
					.map((a) => a.href),
			};
		});
		expect(result).toEqual({ unsafe: [], nameless: [] });
	});

	test('every internal link of the home and of the news answers', async ({ page, request }) => {
		const seen = new Set<string>();
		for (const path of ['/', '/en/', '/novedades/']) {
			await page.goto(path);
			const hrefs = await page.evaluate(() =>
				[...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
					.map((a) => new URL(a.href))
					.filter((url) => url.origin === location.origin)
					.map((url) => url.pathname),
			);
			for (const href of hrefs) seen.add(href);
		}
		const broken: string[] = [];
		for (const href of seen) {
			const response = await request.get(href);
			if (response.status() !== 200) broken.push(`${response.status()} ${href}`);
		}
		expect(broken).toEqual([]);
	});
});

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('nothing loops or moves on the home', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		await page.mouse.wheel(0, 3000);
		await page.waitForTimeout(500);
		const running = await page.evaluate(() =>
			document
				.getAnimations()
				.filter((animation) => animation.playState === 'running')
				.map((animation) => (animation.effect as KeyframeEffect | null)?.target?.className ?? 'unknown'),
		);
		expect(running).toEqual([]);
	});
});

test.describe('FAQ accordion', () => {
	const item = (page: Page, index: number) => page.locator('#faq details').nth(index);

	test('opens and closes by click, one at a time, all closed at the start', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		await expect(page.locator('#faq details')).not.toHaveCount(0);
		await expect(page.locator('#faq details[open]')).toHaveCount(0);
		await item(page, 0).locator('summary').click();
		await expect(item(page, 0)).toHaveAttribute('open', '');
		await item(page, 1).locator('summary').click();
		await expect(item(page, 1)).toHaveAttribute('open', '');
		await expect(item(page, 1).locator('p')).toBeVisible();
		await expect(item(page, 0)).not.toHaveAttribute('open', '');
		await item(page, 1).locator('summary').click();
		await expect(item(page, 1)).not.toHaveAttribute('open', '');
	});

	test('opens and closes from the keyboard alone', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		await item(page, 1).locator('summary').focus();
		await page.keyboard.press('Enter');
		await expect(item(page, 1)).toHaveAttribute('open', '');
		await page.keyboard.press('Space');
		await expect(item(page, 1)).not.toHaveAttribute('open', '');
	});

	test('sends the missing question to the forum from a 44px link after the list', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		// The build of the fallback knows no admin: the link stays in the page. With one it goes to the forum.
		const link = page.locator('#faq .faq-after a');
		await expect(link).toHaveAttribute('href', '#foro');
		await link.scrollIntoViewIfNeeded();
		expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
	});
});

test.describe('language and the forum', () => {
	test('the language switch goes to the other home and back', async ({ page }) => {
		await page.goto('/');
		await page.locator('header a[hreflang="en"]').first().click();
		await expect(page).toHaveURL(/\/en\/$/);
		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
		await page.locator('header a[hreflang="es"]').first().click();
		await expect(page).toHaveURL(/\/$/);
		await expect(page.locator('html')).toHaveAttribute('lang', 'es');
	});

	test('the forum section links only to the admin forum, with a name that says where it goes', async ({ page }) => {
		await page.goto('/');
		const hrefs = await page
			.locator('#foro a[href^="http"]')
			.evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
		// With no admin origin (the committed fallback build) the section keeps its demo and has no way in: nothing broken.
		for (const href of hrefs) expect(new URL(href).pathname).toMatch(/^\/foro/);
	});
});

// A running dev server or deploy, when one is given (`AUDIT_LIVE_URL=http://127.0.0.1:4323`): the page a person gets from a
// cold start. Skipped otherwise, so the suite needs no stack besides the preview.
test.describe('a running site', () => {
	const live = process.env.AUDIT_LIVE_URL;
	test.skip(!live, 'AUDIT_LIVE_URL is not set');

	test('renders the home with its sections, seats and links to the admin, and logs no errors', async ({ page }) => {
		const problems = watch(page);
		await page.goto(`${live}/`, { waitUntil: 'networkidle' });
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		await expect(page.locator('main > section[id]')).not.toHaveCount(0);
		const links = await page
			.locator('[data-enroll]')
			.evaluateAll((items) => items.map((item) => item.getAttribute('href') ?? ''));
		// The committed fallback has no posters: links here mean the admin's content, not the fallback, is on the page.
		expect(links.length).toBeGreaterThan(0);
		for (const href of links) expect(new URL(href).pathname).toMatch(/^\/inscripciones\//);
		await expect(page.locator('[data-wall]')).toHaveAttribute('data-seats', 'live');
		for (const width of WIDTHS) {
			await page.setViewportSize({ width, height: 800 });
			expect(await overflow(page), `${width}px`).toBe(0);
		}
		expect(problems).toEqual([]);
	});
});
