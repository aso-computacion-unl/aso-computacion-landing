import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { blockingViolations } from './support/page';

// axe-core over the pages of the fallback build, with motion reduced so every section is on the page. Serious and critical violations fail the run.
const pages = ['/', '/en/', '/novedades/', '/privacidad/', '/en/privacidad/'];
// The fallback has no news today; when it has some, the first post is scanned too.
const fallback = JSON.parse(readFileSync('src/data/fallback.json', 'utf8')) as { news: { slug: string }[] };
const [firstPost] = fallback.news;
if (firstPost) pages.push(`/novedades/${firstPost.slug}/`);

test.use({ reducedMotion: 'reduce' });

for (const path of pages) {
	test(`${path} has no serious or critical axe violations`, async ({ page }) => {
		await page.goto(path, { waitUntil: 'networkidle' });
		expect(await blockingViolations(page)).toEqual([]);
	});
}
