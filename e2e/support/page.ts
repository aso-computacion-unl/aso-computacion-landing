// What several specs ask a page.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { payload, image } from '../../src/lib/admin-content/test-fixtures';
import type { PublicEvent } from '../../src/lib/admin-content/types';
import { PIXEL } from './admin-site';

const DAY = 86_400_000;
// A calendar day in Ecuador (UTC-5), `offset` days from today: what is "upcoming" depends on the day the build runs.
export const day = (offset: number) => new Date(Date.now() - 5 * 3_600_000 + offset * DAY).toISOString().slice(0, 10);
export const instant = (offset: number) => new Date(Date.now() + offset * DAY).toISOString();

export const event = (
	slug: string,
	title: string,
	offset: number,
	overrides: Partial<PublicEvent> = {},
): PublicEvent => ({
	...payload().events[0],
	slug,
	title,
	date: day(offset),
	featured: false,
	linkUrl: null,
	linkLabel: null,
	photos: [image()],
	...overrides,
});

// Opens a page of a mock-admin build with the images answered locally.
export async function open(page: Page, url: string, waitUntil: 'networkidle' | 'load' = 'networkidle') {
	await page.route('https://res.cloudinary.com/**', (route) =>
		route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
	);
	await page.goto(url, { waitUntil });
	await page.evaluate(() => document.fonts.ready);
}

// The home stays still when the browser draws 3D with the processor, as it does here and in CI: this says there is a
// graphics card. Call it before opening the page. Frames are slow (about 3 per second at 1440 px), so give it time.
export const withGraphics = (page: Page) =>
	page.addInitScript(() => {
		const UNMASKED_RENDERER = 0x9246;
		const real = WebGL2RenderingContext.prototype.getParameter;
		WebGL2RenderingContext.prototype.getParameter = function (this: WebGL2RenderingContext, name: number) {
			return name === UNMASKED_RENDERER ? 'A graphics card' : real.call(this, name);
		};
	});

export const moving = (page: Page) =>
	expect(page.locator('html')).toHaveAttribute('data-motion-ready', 'true', { timeout: 20_000 });

// Two frames: the loop has drawn the page as it is now.
export const drawn = (page: Page) =>
	page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

// Playwright's mouse would also wake the hover; this only scrolls.
export async function scrollTo(page: Page, y: number) {
	await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
	await drawn(page);
}

export const overflow = (page: Page) =>
	page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Strings, not the raw results, so a failure prints what to fix and where.
export async function blockingViolations(page: Page, include?: string) {
	const axe = new AxeBuilder({ page });
	if (include) axe.include(include);
	const { violations } = await axe.analyze();
	return violations
		.filter(({ impact }) => ['serious', 'critical'].includes(impact ?? ''))
		.map(
			({ id, help, nodes }) => `${id}: ${help}\n${nodes.map((n) => `  ${n.target.join(' ')}  ${n.html}`).join('\n')}`,
		);
}
