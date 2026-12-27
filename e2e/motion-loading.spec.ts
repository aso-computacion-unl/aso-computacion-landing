import { devices, expect, test, type Page } from '@playwright/test';
import { drawn, moving, withGraphics } from './support/page';

// The home's motion is fetched after the first paint and only what will be used: GSAP and the 3D mark on any device with
// graphics, Lenis only with a mouse, nothing at all when less motion was asked for.
const LIBRARIES = /\/_astro\/(gsap|lenis|mark-scene|story|home-motion)\./;
const motionChunks = (page: Page) => {
	const loaded = new Set<string>();
	page.on('request', (request) => {
		const chunk = new URL(request.url()).pathname.match(LIBRARIES);
		if (chunk) loaded.add(chunk[1]);
	});
	return loaded;
};

test('a desktop with a mouse gets GSAP, the mark and the smooth scroll', async ({ page }) => {
	const loaded = motionChunks(page);
	await withGraphics(page);
	await page.goto('/');
	await moving(page);
	expect([...loaded].sort()).toEqual(['gsap', 'home-motion', 'lenis', 'mark-scene', 'story']);
});

test.describe('touch screen', () => {
	// defaultBrowserType would force a new worker; the touch emulation is all this suite needs.
	const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
	test.use(phone);

	test('keeps the motion but skips the smooth scroll', async ({ page }) => {
		const loaded = motionChunks(page);
		await withGraphics(page);
		await page.goto('/');
		await moving(page);
		expect([...loaded].sort()).toEqual(['gsap', 'home-motion', 'mark-scene', 'story']);
	});
});

test('no library competes with the page: they are asked for once it has loaded', async ({ page }) => {
	await withGraphics(page);
	await page.goto('/');
	await moving(page);
	const { loaded, asked } = await page.evaluate(() => ({
		loaded: (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventEnd,
		asked: performance
			.getEntriesByType('resource')
			.filter(({ name }) => /mark-scene|gsap|lenis/.test(name))
			.map(({ startTime }) => startTime),
	}));
	expect(asked.length).toBeGreaterThan(0);
	expect(Math.min(...asked)).toBeGreaterThan(loaded);
});

test.describe('still pages', () => {
	test.use({ reducedMotion: 'reduce' });

	test('with reduced motion nothing is loaded and nothing moves', async ({ page }) => {
		const loaded = motionChunks(page);
		await page.goto('/', { waitUntil: 'networkidle' });
		await page.waitForTimeout(1500);
		expect([...loaded]).toEqual([]);
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/);
		await expect(page.locator('html')).not.toHaveAttribute('data-motion-ready', 'true');
	});
});

test('the inner pages load no motion library', async ({ page }) => {
	const loaded = motionChunks(page);
	for (const path of ['/novedades/', '/privacidad/', '/no-existe/'])
		await page.goto(path, { waitUntil: 'networkidle' });
	expect([...loaded]).toEqual([]);
});

test('nothing is drawn while nothing changes, and nothing at all where no mark is on screen', async ({ page }) => {
	await withGraphics(page);
	await page.addInitScript(() => {
		const count = { draws: 0 };
		Object.assign(window, { count });
		const real = WebGL2RenderingContext.prototype.drawElements;
		WebGL2RenderingContext.prototype.drawElements = function (this: WebGL2RenderingContext, ...args) {
			count.draws += 1;
			real.apply(this, args);
		};
	});
	await page.goto('/');
	await moving(page);
	const draws = () => page.evaluate(() => (window as unknown as { count: { draws: number } }).count.draws);
	await page.locator('#directiva').evaluate((section) => section.scrollIntoView({ block: 'start' }));
	await page.waitForTimeout(800);
	await drawn(page);
	const before = await draws();
	expect(before).toBeGreaterThan(0);
	await page.waitForTimeout(800);
	expect(await draws()).toBe(before);
});
