import { expect, test, type Page } from '@playwright/test';

// The page opens with the hero (the headline, its two actions, the framed photo and the next activity) and the ribbon,
// with no isotype moment. Actividades is a track read from the founding to what comes next: a plain list by default, a
// pinned row that slides sideways with motion on a wide screen.

const stops = (page: Page) => page.locator('#actividades [data-trail-item]');

// Scroll the page until the pinned track has shown its last stop, noting every stop that was fully on screen.
const scrollThroughTrack = (page: Page) =>
	page.evaluate(async () => {
		const items = [...document.querySelectorAll<HTMLElement>('#actividades [data-trail-item]')];
		const seen = new Set<number>();
		const spacer = document.getElementById('actividades')!.parentElement!;
		const start = spacer.getBoundingClientRect().top + scrollY;
		const end = start + spacer.offsetHeight;
		for (let y = start; y <= end; y += 120) {
			window.scrollTo({ top: y, behavior: 'instant' });
			await new Promise((resolve) => setTimeout(resolve, 90));
			items.forEach((item, index) => {
				const box = item.getBoundingClientRect();
				if (box.left >= 0 && box.right <= innerWidth + 1 && box.top >= 0 && box.top < innerHeight) seen.add(index);
			});
		}
		await new Promise((resolve) => setTimeout(resolve, 900));
		items.forEach((item, index) => {
			const box = item.getBoundingClientRect();
			if (box.left >= 0 && box.right <= innerWidth + 1 && box.top >= 0 && box.top < innerHeight) seen.add(index);
		});
		return { count: items.length, seen: [...seen].sort((a, b) => a - b) };
	});

test.describe('the hero', () => {
	test('has the headline, the photo and the shortcuts, and no mark, stem or pin', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByRole('heading', { level: 1 })).toContainText('Computación');
		await expect(
			page.locator('#top').getByRole('img', { name: 'Tres estudiantes sonríen frente a sus laptops' }),
		).toBeVisible();
		await expect(page.getByRole('navigation', { name: 'Atajos' }).getByRole('link')).not.toHaveCount(0);
		await expect(page.locator('#top [data-opener-mark], #top svg.hero-mark-svg, #top [data-hero-stem]')).toHaveCount(0);
	});

	test.describe('on a phone', () => {
		test.use({ viewport: { width: 390, height: 844 } });

		test('the headline and the shortcuts are in the first viewport, then the photo and the mini ticket', async ({
			page,
		}) => {
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			const actions = (await page.getByRole('navigation', { name: 'Atajos' }).boundingBox())!;
			const photo = (await page.locator('#top .hero-frame').boundingBox())!;
			expect(photo.y).toBeGreaterThanOrEqual(actions.y + actions.height);
			expect(photo.y).toBeLessThan(844);
			// The mini ticket is there only while something is upcoming.
			const mini = page.locator('#top .hero-mini');
			if ((await mini.count()) > 0)
				expect((await mini.boundingBox())!.y).toBeGreaterThanOrEqual(photo.y + photo.height);
			for (const link of await page.getByRole('navigation', { name: 'Atajos' }).getByRole('link').all()) {
				const box = await link.boundingBox();
				expect(box?.height).toBeGreaterThanOrEqual(44);
				expect(box?.y).toBeLessThan(844);
			}
		});
	});
});

test.describe('the Actividades track', () => {
	test('reads from the founding to HEAD, the next activity and what comes next', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('#actividades .eyebrow')).toContainText(/Actividades · 2020–\d{4}/);
		await expect(page.getByRole('heading', { level: 2, name: 'Lo que ya hicimos' })).toBeVisible();
		await expect(stops(page).first()).toHaveClass(/trail-initial/);
		await expect(stops(page).first()).toContainText('Nace ASO Computación');
		// HEAD: the current board, with the way to it.
		const head = page.locator('#actividades .trail-head');
		await expect(head).toHaveCount(1);
		await expect(head.locator('.trail-fig')).toHaveText('HEAD');
		await expect(head).toContainText('HEAD · hoy');
		await expect(head.getByRole('link', { name: 'Conocer a la directiva' })).toHaveAttribute('href', '#directiva');
		// «Lo que sigue» closes the track, with the way to Instagram in a new tab.
		const next = stops(page).last();
		await expect(next).toHaveClass(/trail-next/);
		await expect(next).toContainText('Lo que sigue');
		await expect(next.getByRole('link', { name: /Abrir Instagram/ })).toHaveAttribute('target', '_blank');
		await expect(page.locator('#actividades .act-note')).toContainText('Todo se anuncia primero en Instagram');
		// Every stop after HEAD is still to come; the ones before it already happened.
		const kinds = await stops(page).evaluateAll((items) =>
			items.map((item) => item.className.match(/\btrail-(initial|commit|merge|head|upcoming|next)\b/)![1]),
		);
		const at = kinds.indexOf('head');
		expect(kinds.slice(0, at).every((kind) => ['initial', 'commit', 'merge'].includes(kind))).toBe(true);
		expect(kinds.slice(at + 1, -1).every((kind) => kind === 'upcoming')).toBe(true);
	});

	test('the next activity points to its ticket', async ({ page }) => {
		await page.goto('/');
		const soon = page.locator('#actividades .trail-item.is-next');
		test.skip((await soon.count()) === 0, 'the build has no upcoming activities');
		await expect(soon.locator('.trail-fig')).toContainText('siguiente');
		const link = soon.getByRole('link', { name: /Ver el boleto/ });
		const href = (await link.getAttribute('href'))!;
		expect(href).toMatch(/^#inscripciones-/);
		await expect(page.locator(href)).toHaveCount(1);
	});

	test('every control of the section is a 44 px target', async ({ page }) => {
		await page.goto('/');
		const small = await page
			.locator('#actividades')
			.locator('button:visible, a:visible')
			.evaluateAll((nodes) =>
				nodes
					.map((node) => ({ node: node.className || node.tagName, height: node.getBoundingClientRect().height }))
					.filter((control) => control.height < 44),
			);
		expect(small).toEqual([]);
	});

	test.describe('on a wide screen with motion', () => {
		test.use({ viewport: { width: 1440, height: 900 } });

		test('pins and slides the track sideways, and every stop comes into view', async ({ page }) => {
			await page.goto('/');
			await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
			await expect(page.locator('#actividades')).toHaveClass(/\bis-h\b/);
			// One row: every stop at the same height, left to right.
			const boxes = await stops(page).evaluateAll((items) => items.map((item) => item.getBoundingClientRect()));
			expect(new Set(boxes.map((box) => Math.round(box.top))).size).toBe(1);
			expect(boxes.map((box) => box.left)).toEqual([...boxes.map((box) => box.left)].sort((a, b) => a - b));
			const { count, seen } = await scrollThroughTrack(page);
			expect(seen).toEqual([...Array(count).keys()]);
		});

		test('the keyboard reaches every link of the pinned track, each one on screen when it has focus', async ({
			page,
		}) => {
			await page.goto('/');
			await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
			await expect(page.locator('#actividades')).toHaveClass(/\bis-h\b/);
			const links = page.locator('#actividades [data-trail] a');
			const total = await links.count();
			expect(total).toBeGreaterThan(1);
			// Tab in from the last chip, then through the track.
			await page.locator('#actividades [data-filter]').last().focus();
			for (let index = 0; index < total; index += 1) {
				await page.keyboard.press('Tab');
				await expect(links.nth(index)).toBeFocused();
				await expect(links.nth(index)).toBeInViewport({ ratio: 1 });
				await expect(links.nth(index)).toHaveCSS('outline-style', 'solid');
			}
		});
	});

	test.describe('with reduced motion', () => {
		test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

		test('is a static list: no pin, the stops one under the other, all in the page', async ({ page }) => {
			await page.goto('/');
			await page.waitForTimeout(1500);
			await expect(page.locator('#actividades')).not.toHaveClass(/\bis-h\b/);
			await expect(page.locator('.pin-spacer')).toHaveCount(0);
			const boxes = await stops(page).evaluateAll((items) =>
				items.map((item) => {
					const box = item.getBoundingClientRect();
					return { top: box.top, bottom: box.bottom, left: box.left, right: box.right };
				}),
			);
			for (let index = 1; index < boxes.length; index += 1) {
				expect(boxes[index].top).toBeGreaterThanOrEqual(boxes[index - 1].bottom - 1);
			}
			expect(boxes.every((box) => box.left >= 0 && box.right <= 1440)).toBe(true);
			await expect(stops(page).locator('.trail-text').first()).toHaveCSS('-webkit-line-clamp', 'none');
		});
	});

	test.describe('on a phone', () => {
		test.use({ viewport: { width: 390, height: 844 } });

		test('is the same list, with no sideways scroll', async ({ page }) => {
			await page.goto('/');
			await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
			await expect(page.locator('#actividades')).not.toHaveClass(/\bis-h\b/);
			const lefts = await stops(page).evaluateAll((items) =>
				items.map((item) => Math.round(item.getBoundingClientRect().left)),
			);
			expect(new Set(lefts).size).toBe(1);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
			).toBe(0);
		});
	});
});
