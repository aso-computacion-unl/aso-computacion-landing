import { expect, test } from '@playwright/test';

// The news and forum sections of the home are teasers: a few stories as plain links and a button to the page that has the
// rest (the forum also keeps the Google sign-in under its call). The committed fallback has no news, so the news section
// is not on the page of a plain build: its tests skip when there are no rows, and run against a build with news
// (ADMIN_CONTENT_URL pointing at an admin). The fallback has no admin origin either, so the forum links only exist in
// a build with one.

test.describe('news teaser', () => {
	test('lists at most three posts, each a link to its post, and one button to the news page', async ({ page }) => {
		await page.goto('/');
		const rows = page.locator('#novedades .news-grid a');
		const count = await rows.count();
		test.skip(count === 0, 'needs a build with news (the fallback has none)');

		expect(count).toBeLessThanOrEqual(3);
		for (let i = 0; i < count; i++) {
			await expect(rows.nth(i)).toHaveAttribute('href', /\/novedades\/[^/]+\/?$/);
			await expect(rows.nth(i).locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
			await expect(rows.nth(i).locator('.news-title')).not.toBeEmpty();
		}
		const head = page.locator('#novedades header.section-head');
		await expect(head.getByRole('link')).toHaveCount(1);
		await expect(head.getByRole('link', { name: /Ver todas las novedades/ })).toHaveAttribute('href', '/novedades');
		// No terminal window any more.
		await expect(page.locator('#novedades .term-win')).toHaveCount(0);
	});

	test.describe('without JS', () => {
		test.use({ javaScriptEnabled: false });

		test('keeps every row and the button as plain links', async ({ page }) => {
			await page.goto('/');
			const rows = await page.locator('#novedades .news-grid a').all();
			test.skip(rows.length === 0, 'the build has no news, so the section is not on the page');

			for (const row of rows) await expect(row).toHaveAttribute('href', /\/novedades\//);
			await expect(page.locator('#novedades header.section-head').getByRole('link')).toHaveAttribute(
				'href',
				'/novedades',
			);
		});
	});
});

test.describe('forum teaser', () => {
	test('shows at most three example threads beside its call, with no tabs and no feed', async ({ page }) => {
		await page.goto('/');
		const forum = page.locator('#foro');
		const rows = forum.locator('.forum-list li');
		const count = await rows.count();
		expect(count).toBeGreaterThan(0);
		expect(count).toBeLessThanOrEqual(3);
		for (let i = 0; i < count; i++) await expect(rows.nth(i).locator('.forum-title')).not.toBeEmpty();

		await expect(forum.getByRole('heading', { level: 2, name: 'Pregunta, propón, arma equipo' })).toBeVisible();
		await expect(forum.locator('.forum-note')).toContainText('@unl.edu.ec');
		// The terminal bits are gone: no category tabs, no grep prompt, no live feed, no steps, no app window.
		await expect(forum.getByRole('tablist')).toHaveCount(0);
		await expect(forum.getByText('$ git log --grep=')).toHaveCount(0);
		await expect(forum.locator('[data-forum-feed], [data-forum-thread], .forum-steps, .forum-app')).toHaveCount(0);
		// The example threads stay marked as demo content.
		await expect(forum.locator('.demo-tag')).toHaveCount(1);
	});

	test('sends every thread, the sign-in and both links to the forum on the admin', async ({ page }) => {
		await page.goto('/');
		const forum = page.locator('#foro');
		const links = forum.locator('a[href^="http"]');
		// Without an admin origin (the committed fallback build) there is no way in: nothing links out, nothing is broken.
		const hasForum = (await links.count()) > 0;
		if (!hasForum) {
			await expect(forum.locator('a.forum-link')).toHaveCount(0);
			await expect(forum.getByRole('link')).toHaveCount(0);
			return;
		}
		const all = forum.getByRole('link', { name: /Ver todos los hilos/ });
		await expect(all).toHaveCount(1);
		const href = (await all.getAttribute('href')) ?? '';
		expect(new URL(href).pathname).toMatch(/^\/foro/);
		for (const row of await forum.locator('a.forum-link').all()) await expect(row).toHaveAttribute('href', href);
		await expect(forum.getByRole('link', { name: /Entrar con Google/ })).toHaveAttribute('href', href);
		await expect(forum.getByRole('link', { name: /\+ Nuevo hilo/ })).toHaveAttribute('href', href);
	});

	test('on a phone a thread is its category over its title, the call over the threads', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 800 });
		await page.goto('/');
		const forum = page.locator('#foro');
		const row = forum.locator('.forum-link').first();
		const kind = (await row.locator('.forum-kind').boundingBox())!;
		const title = (await row.locator('.forum-title').boundingBox())!;
		expect(kind.y + kind.height).toBeLessThanOrEqual(title.y);
		const heading = (await forum.getByRole('heading', { level: 2 }).boundingBox())!;
		const list = (await forum.locator('.forum-list').boundingBox())!;
		expect(heading.y + heading.height).toBeLessThanOrEqual(list.y);
	});

	test.describe('without JS', () => {
		test.use({ javaScriptEnabled: false });

		test('shows the same teaser as plain markup', async ({ page }) => {
			await page.goto('/');
			const forum = page.locator('#foro');
			await expect(forum.locator('.forum-list li').first()).toBeVisible();
			await expect(forum.getByRole('heading', { level: 2, name: 'Pregunta, propón, arma equipo' })).toBeVisible();
		});
	});
});
