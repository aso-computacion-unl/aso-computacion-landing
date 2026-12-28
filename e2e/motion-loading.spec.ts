import { devices, expect, test, type Page } from '@playwright/test';
import { moving } from './support/page';

// The home moves with its own small script, transforms and the browser's animations: no motion library, no canvas and no
// WebGL on any device. Nothing at all when less motion was asked for.
const LIBRARIES = /gsap|scrolltrigger|lenis|three|mark-scene|home-motion/i;

// Every script the page asks for, and every canvas context.
async function watch(page: Page) {
	const scripts: string[] = [];
	page.on('request', (request) => {
		if (request.resourceType() === 'script') scripts.push(new URL(request.url()).pathname);
	});
	await page.addInitScript(() => {
		const asked: string[] = [];
		Object.assign(window, { asked });
		const real = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
			asked.push(String(args[0]));
			return (real as (...a: unknown[]) => unknown).apply(this, args);
		} as typeof real;
	});
	return scripts;
}

async function noLibrary(page: Page, scripts: string[]) {
	expect(scripts.filter((script) => LIBRARIES.test(script))).toEqual([]);
	await expect(page.locator('canvas')).toHaveCount(0);
	expect(await page.evaluate(() => (window as unknown as { asked: string[] }).asked)).toEqual([]);
}

test('a desktop with a mouse moves with no library, no canvas and no WebGL', async ({ page }) => {
	const scripts = await watch(page);
	await page.goto('/', { waitUntil: 'networkidle' });
	await moving(page);
	expect(scripts.length).toBeGreaterThan(0);
	await noLibrary(page, scripts);
});

test.describe('touch screen', () => {
	// defaultBrowserType would force a new worker; the touch emulation is all this suite needs.
	const { defaultBrowserType: _, ...phone } = devices['Pixel 7'];
	test.use(phone);

	test('a phone gets the same motion, with no library either', async ({ page }) => {
		const scripts = await watch(page);
		await page.goto('/', { waitUntil: 'networkidle' });
		await moving(page);
		await noLibrary(page, scripts);
	});
});

test.describe('still pages', () => {
	test.use({ reducedMotion: 'reduce' });

	test('with reduced motion nothing is pinned and nothing moves', async ({ page }) => {
		const scripts = await watch(page);
		await page.goto('/', { waitUntil: 'networkidle' });
		await page.waitForTimeout(1500);
		await noLibrary(page, scripts);
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/);
		expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
		for (const pinned of await page.locator('.story-front, .pitch-in, .demo').all())
			await expect(pinned).not.toHaveCSS('position', 'sticky');
	});
});

test('asking for less motion half way stops it', async ({ page }) => {
	await page.goto('/', { waitUntil: 'networkidle' });
	await moving(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/);
});

test('selected text can be read', async ({ page }) => {
	await page.goto('/');
	const { ink, ground } = await page.evaluate(() => {
		const { color, backgroundColor } = getComputedStyle(document.querySelector('h1')!, '::selection');
		return { ink: color, ground: backgroundColor };
	});
	expect({ ink, ground }).toEqual({ ink: 'rgb(255, 255, 255)', ground: 'rgb(10, 42, 77)' });
});

test('the inner pages load no motion', async ({ page }) => {
	const scripts = await watch(page);
	for (const path of ['/novedades/', '/privacidad/', '/no-existe/']) {
		await page.goto(path, { waitUntil: 'networkidle' });
		await noLibrary(page, scripts);
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/);
	}
	expect(scripts.filter((script) => script.includes('HomePage'))).toEqual([]);
});
