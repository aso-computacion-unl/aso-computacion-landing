import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { moving, scrollTo, withGraphics } from './support/page';

// The other axe specs run with motion reduced. This one scans the page as it moves, after the hero came in and at one stop
// per section: the text over the canvas, the header over each ground and the headline's name.
test.setTimeout(150_000);

for (const { path, name } of [
	{ path: '/', name: 'Computación se arma contigo.' },
	{ path: '/en/', name: 'Computing is built with you.' },
]) {
	test(`${path} keeps the headline's name and has no axe violations while it moves`, async ({ page }) => {
		await withGraphics(page);
		await page.setViewportSize({ width: 1000, height: 700 });
		await page.goto(path, { waitUntil: 'networkidle' });
		await moving(page);
		await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
		const stops = await page.evaluate(() => {
			const pinned = document.querySelector<HTMLElement>('.story')!.offsetHeight - window.innerHeight;
			const sections = [...document.querySelectorAll('main > section[id]:not(.story), footer')];
			return [
				0,
				...[0.86, 1.88, 2.48, 2.8].map((screens) => (pinned * screens) / 3.92),
				...sections.map((section) => section.getBoundingClientRect().top + window.scrollY - 90),
			].map(Math.round);
		});
		const found: string[] = [];
		for (const y of stops) {
			await scrollTo(page, y);
			await page.waitForTimeout(500);
			const { violations } = await new AxeBuilder({ page }).analyze();
			for (const { id, nodes } of violations)
				for (const node of nodes) found.push(`y=${y} ${id} ${node.target.join(' ')} ${node.any[0]?.message ?? ''}`);
		}
		expect(found).toEqual([]);
	});
}
