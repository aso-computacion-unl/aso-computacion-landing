import { expect, test, type Page } from '@playwright/test';

// The headline lines never wrap (`white-space: nowrap`), and the title size is capped by its column's width (11cqi, less
// in English), so the widest line, cursor included, has to stay inside the column: from 1024px up the framed photo sits
// right of it, below that the column is the page.
const measure = (page: Page) =>
	page.evaluate(() => {
		const column = document.querySelector('.hero-title')!.getBoundingClientRect();
		const lines = [...document.querySelectorAll('.hero-line > span')].map((line) => {
			const range = document.createRange();
			range.selectNodeContents(line);
			return range.getBoundingClientRect().right;
		});
		return {
			widest: Math.max(...lines),
			column: column.right,
			photo: document.querySelector('.hero-frame')!.getBoundingClientRect().left,
			page: document.documentElement.scrollWidth,
		};
	});

for (const path of ['/', '/en/']) {
	for (const width of [1024, 1100, 1280, 1440, 1920]) {
		test(`${path} headline stays inside its column and clear of the photo at ${width}px`, async ({ browser }) => {
			const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width, height: 900 } });
			const page = await context.newPage();
			await page.goto(path);
			await page.evaluate(() => document.fonts.ready);
			const box = await measure(page);
			expect(box.widest).toBeLessThanOrEqual(box.column + 1);
			expect(box.widest).toBeLessThan(box.photo);
			expect(box.page).toBeLessThanOrEqual(width);
			await context.close();
		});
	}

	for (const width of [320, 390]) {
		test(`${path} headline stays inside the page at ${width}px, with the photo below it`, async ({ browser }) => {
			const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width, height: 844 } });
			const page = await context.newPage();
			await page.goto(path);
			await page.evaluate(() => document.fonts.ready);
			const box = await measure(page);
			expect(box.widest).toBeLessThanOrEqual(box.column + 1);
			expect(box.page).toBeLessThanOrEqual(width);
			const title = await page.locator('.hero-title').boundingBox();
			const photo = await page.locator('.hero-frame').boundingBox();
			expect(photo!.y).toBeGreaterThan(title!.y + title!.height);
			await context.close();
		});
	}
}

test('the photo frame reaches from the headline row down to the mini ticket on a wide screen', async ({ browser }) => {
	const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
	const page = await context.newPage();
	await page.goto('/');
	const mini = page.locator('.hero-mini');
	test.skip((await mini.count()) === 0, 'the build has no upcoming activities');
	const frame = (await page.locator('.hero-frame').boundingBox())!;
	const title = (await page.locator('.hero-title').boundingBox())!;
	const ticket = (await mini.boundingBox())!;
	expect(Math.abs(frame.y - title.y)).toBeLessThanOrEqual(2);
	expect(Math.abs(frame.y + frame.height - (ticket.y + ticket.height))).toBeLessThanOrEqual(2);
	expect(frame.width).toBeLessThanOrEqual(560);
	await expect(page.locator('.hero-frame img')).toHaveCSS('object-position', '66% 50%');
	await expect(page.locator('.hero-frame img')).toHaveAttribute('alt', 'Tres estudiantes sonríen frente a sus laptops');
	await context.close();
});
