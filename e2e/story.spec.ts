import { expect, test, type Page } from '@playwright/test';
import { drawn, moving, scrollTo, withGraphics } from './support/page';

// The story of the home: from the hero to the sign-ups, one scene that depends only on the scroll. What it draws at each
// point is a pure function with its own unit tests (src/lib/isotype/story.test.ts); here, the page that plays it.

test.setTimeout(90_000);

const LENGTH = 3.92;
const pinned = (page: Page) =>
	page.evaluate(() => document.querySelector<HTMLElement>('.story')!.offsetHeight - window.innerHeight);

// The lines a person can read now: at least half of the line shows through its mask.
const readable = (page: Page) =>
	page.evaluate(() =>
		['.hero h1', ...[1, 2, 3, 4, 5].map((n) => `.beat:nth-child(${n})`)].filter((selector) =>
			[...document.querySelectorAll(`${selector} .line`)].some((mask) => {
				const m = mask.getBoundingClientRect();
				const t = mask.firstElementChild!.getBoundingClientRect();
				const shown = Math.min(m.bottom, t.bottom) - Math.max(m.top, t.top);
				return shown > t.height / 2 && m.bottom > 0 && m.top < window.innerHeight;
			}),
		),
	);

// Everything the story writes on the page, except on the photo while it is hidden.
const state = (page: Page) =>
	page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>('.story-stage, .story-stage *, .beats *, .hero .line > i, .hero-foot')]
			.map((el) => (el.matches('.story-photo[style*="hidden"] img') ? '' : (el.getAttribute('style') ?? '')))
			.join('\n'),
	);

// Fewer stops on the big screen, where every frame is slow without a graphics card.
for (const [width, height, step] of [
	[1440, 900, 0.3],
	[390, 844, 0.1],
]) {
	test.describe(`at ${width}x${height}`, () => {
		test.use({ viewport: { width, height } });

		test('says one thing at a time, and the same going down and up', async ({ page }) => {
			test.setTimeout(150_000);
			await withGraphics(page);
			await page.goto('/');
			await moving(page);
			const screens = (await pinned(page)) / LENGTH;
			const stops = Array.from({ length: 3.3 / step + 1 }, (_, i) => Math.round(i * step * screens));
			// GSAP writes on the hero the first time it moves; compare from there.
			await scrollTo(page, 200);
			const down: string[] = [];
			const said = new Set<string>();
			for (const y of stops) {
				await scrollTo(page, y);
				const now = await readable(page);
				expect(now.length, `at ${y}px: ${now.join(' and ')}`).toBeLessThanOrEqual(1);
				now.forEach((line) => said.add(line));
				down.push(await state(page));
			}
			expect([...said]).toEqual(['.hero h1', ...[1, 2, 3, 4, 5].map((n) => `.beat:nth-child(${n})`)]);
			for (const [i, y] of [...stops.entries()].reverse()) {
				await scrollTo(page, y);
				expect(await state(page), `back at ${y}px`).toBe(down[i]);
			}
		});

		test('opens the photo over the whole screen and says it is an example until then', async ({ page }) => {
			await withGraphics(page);
			await page.goto('/');
			await moving(page);
			const screens = (await pinned(page)) / LENGTH;
			await scrollTo(page, 1.88 * screens);
			await expect(page.locator('.beats .tag')).toHaveText('Ejemplo');
			await expect(page.locator('.beats .tag')).toHaveCSS('opacity', '1');
			await scrollTo(page, 2.8 * screens);
			const photo = await page.locator('.story-photo').evaluate((el) => {
				const { left, top, right, bottom } = el.getBoundingClientRect();
				return {
					clip: el.style.clipPath,
					covers: left <= 0 && top <= 0 && right >= innerWidth && bottom >= innerHeight,
				};
			});
			expect(photo).toEqual({ clip: 'none', covers: true });
			// The photo is real, and says what it is.
			await expect(page.locator('.beats .tag')).toHaveCSS('opacity', '0');
			await expect(page.locator('.photo-note')).toHaveText('Bienvenida a primer ciclo, en el auditorio.');
			await expect(page.locator('.photo-note')).toHaveCSS('opacity', '1');
		});
	});
}

test('every line of the story fits a small phone, in both languages', async ({ page }) => {
	await withGraphics(page);
	await page.setViewportSize({ width: 320, height: 568 });
	for (const path of ['/', '/en/']) {
		await page.goto(path);
		await moving(page);
		const cut = await page.locator('.beat i').evaluateAll((lines) =>
			lines
				.map((line) => ({ text: line.textContent, box: line.getBoundingClientRect() }))
				.filter(({ box }) => box.width === 0 || box.left < 0 || box.right > window.innerWidth)
				.map(({ text }) => text),
		);
		expect(cut, path).toEqual([]);
	}
});

test('the hero yields to someone who scrolls before the motion is ready', async ({ page }) => {
	await withGraphics(page);
	await page.goto('/');
	await page.mouse.move(700, 500);
	await page.mouse.wheel(0, 900);
	await moving(page);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
	await drawn(page);
	expect(await readable(page)).not.toContain('.hero h1');
});

test('a link of the header lands clear of the header, from the top and from below', async ({ page }) => {
	await withGraphics(page);
	await page.goto('/');
	await moving(page);
	const nav = page.locator('[data-site-nav]');
	const { height } = (await nav.boundingBox())!;
	for (const id of ['inscripciones', 'directiva', 'foro']) {
		await nav.locator(`nav a[href="#${id}"]`).click();
		const top = () => page.locator(`#${id} h2`).evaluate((heading) => heading.getBoundingClientRect().top);
		await expect.poll(top, { timeout: 8000 }).toBeLessThan(400);
		await page.waitForTimeout(400);
		expect(await top(), id).toBeGreaterThanOrEqual(height);
	}
});

test.describe('without the motion', () => {
	const complete = async (page: Page) => {
		await expect(page.locator('.still')).toHaveCount(5);
		for (const still of await page.locator('.still').all()) await expect(still).toBeVisible();
		await expect(page.locator('.mark-hero')).toBeVisible();
		await expect(page.locator('.story-stage')).toBeHidden();
	};

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });
		test('the story is five stills, all in the page', async ({ page }) => {
			await page.goto('/');
			await complete(page);
		});
	});

	test.describe('without JavaScript', () => {
		test.use({ javaScriptEnabled: false });
		test('the page is complete: the stills, the three exchanges, every activity and the questions', async ({
			page,
		}) => {
			await page.goto('/');
			await complete(page);
			for (const panel of await page.locator('.voice-open, .done-panel').all()) await expect(panel).toBeVisible();
			await expect(page.locator('#faq details').first()).toBeVisible();
		});
	});

	test('a browser that draws 3D with the processor gets the stills too', async ({ page }) => {
		await page.goto('/', { waitUntil: 'networkidle' });
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/, { timeout: 8000 });
		await complete(page);
	});

	test('a browser without WebGL gets the stills and never downloads three.js', async ({ page }) => {
		const scripts: string[] = [];
		page.on('request', (request) => scripts.push(request.url()));
		await page.addInitScript(() => {
			const real = HTMLCanvasElement.prototype.getContext;
			HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
				return String(args[0]).startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).apply(this, args);
			} as typeof real;
		});
		await page.goto('/', { waitUntil: 'networkidle' });
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/, { timeout: 8000 });
		await complete(page);
		expect(scripts.filter((url) => url.includes('mark-scene'))).toEqual([]);
	});

	test('losing the 3D half way leaves the whole page in its place', async ({ page }) => {
		await withGraphics(page);
		await page.goto('/');
		await moving(page);
		await page.locator('#foro').evaluate((section) => section.scrollIntoView());
		await drawn(page);
		await page.evaluate(() => {
			const canvas = document.querySelector<HTMLCanvasElement>('#mark')!;
			canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
		});
		await expect(page.locator('html')).not.toHaveClass(/has-scene/);
		await expect(page.locator('#foro')).toBeInViewport();
		await complete(page);
	});
});
