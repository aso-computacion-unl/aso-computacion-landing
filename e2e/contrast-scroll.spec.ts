import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { moving, scrollTo } from './support/page';

// The other axe specs run with motion reduced. This one scans the page as it moves: the hero at both ends, one
// stop per section and each step of the two phones, with the header over each ground, and the headline's name.
test.setTimeout(150_000);

for (const { path, name } of [
	{ path: '/', name: 'Computación se arma contigo.' },
	{ path: '/en/', name: 'Computing is built with you.' },
]) {
	test(`${path} keeps the headline's name and has no axe violations while it moves`, async ({ page }) => {
		await page.setViewportSize({ width: 1000, height: 700 });
		await page.goto(path, { waitUntil: 'networkidle' });
		await moving(page);
		await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
		const stops = await page.evaluate(() => {
			const topOf = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
			const pinned = document.querySelector<HTMLElement>('.story')!.offsetHeight - window.innerHeight;
			const sections = [...document.querySelectorAll('main > section:not(.story), footer')];
			const demos = [...document.querySelectorAll<HTMLElement>('[data-demo]')];
			return [
				0,
				pinned,
				...sections.map((section) => topOf(section) - 90),
				...demos.flatMap((demo) =>
					[0.15, 0.5, 0.95].map((at) => topOf(demo) + (demo.offsetHeight - window.innerHeight) * at),
				),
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
