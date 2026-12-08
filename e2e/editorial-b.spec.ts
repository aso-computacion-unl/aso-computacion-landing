import { expect, test, type Page } from '@playwright/test';
import { image, newsItem, openRegistration, payload, unlRegistration } from '../src/lib/admin-content/test-fixtures';
import type { PublicEvent } from '../src/lib/admin-content/types';
import {
	PIXEL,
	buildSite,
	serveDirectory,
	startMockAdmin,
	type MockAdmin,
	type StaticSite,
} from './support/admin-site';

// The editorial sections of the home (S5 ticket strips, S6 news front page, S7 forum window), against a real build
// with a mock admin: six upcoming events (so a long list of strips), three news posts and an admin origin (so the forum
// links out). One build, serial, like the other specs that build.
test.describe.configure({ mode: 'serial' });

const DAY = 86_400_000;
const day = (offset: number) => new Date(Date.now() - 5 * 3_600_000 + offset * DAY).toISOString().slice(0, 10);
const instant = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString();

const event = (slug: string, title: string, offset: number, overrides: Partial<PublicEvent> = {}): PublicEvent => ({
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

const content = (admin: string) =>
	payload({
		events: [
			event('uno', 'Taller abierto', 5, {
				registration: openRegistration({
					capacity: 40,
					deadline: instant(4),
					endpoint: `${admin}/api/public/events/uno/registrations`,
				}),
			}),
			event('dos', 'Charla con cuenta UNL', 10, {
				registration: unlRegistration({ url: `${admin}/inscripciones/dos` }),
			}),
			event('tres', 'Taller libre', 15, { calendarUrl: `${admin}/api/public/events/tres/calendar.ics` }),
			event('cuatro', 'Hackatón', 20, { calendarUrl: `${admin}/api/public/events/cuatro/calendar.ics` }),
			event('cinco', 'Torneo', 25),
			event('seis', 'Feria de proyectos', 30),
		],
		news: [
			newsItem({ slug: 'a', title: 'Resultados del torneo', publishedAt: '2026-10-28' }),
			newsItem({ slug: 'b', title: 'Abrimos inscripciones al taller de Git', publishedAt: '2026-10-20' }),
			newsItem({ slug: 'c', title: 'Nuevo laboratorio para la carrera', publishedAt: '2026-10-05' }),
		],
	});

let admin: MockAdmin;
let site: StaticSite;

test.beforeAll(async () => {
	test.setTimeout(240_000);
	admin = await startMockAdmin({ content });
	const built = await buildSite('editorial-b', { ADMIN_CONTENT_URL: `${admin.url}/api/public/content` });
	expect(built.exitCode, built.output).toBe(0);
	site = await serveDirectory(built.outDir);
});

test.afterAll(async () => {
	await Promise.all([site?.close(), admin?.close()]);
});

const open = async (page: Page) => {
	await page.route('https://res.cloudinary.com/**', (route) =>
		route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
	);
	await page.goto(site.url, { waitUntil: 'networkidle' });
};

const noSideScroll = async (page: Page) => {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
};

test.describe('tickets', () => {
	test.use({ reducedMotion: 'reduce' });

	test('six tickets are six strips in one list: no rail, no arrows, nothing to scroll sideways', async ({ page }) => {
		await open(page);
		const list = page.locator('#inscripciones .tk-list');
		await expect(list.locator('.tk-item')).toHaveCount(6);
		await expect(page.locator('#inscripciones .tk-rail-ui, #inscripciones [data-rail]')).toHaveCount(0);
		const boxes = await list.locator('.tk').evaluateAll((strips) =>
			strips.map((strip) => {
				const { x, y, width } = strip.getBoundingClientRect();
				return { x: Math.round(x), y, width: Math.round(width) };
			}),
		);
		expect(new Set(boxes.map((box) => box.x)).size).toBe(1);
		expect(new Set(boxes.map((box) => box.width)).size).toBe(1);
		expect(boxes.map((box) => box.y)).toEqual([...boxes.map((box) => box.y)].sort((a, b) => a - b));
		expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
	});

	test('every ticket is ink on paper: no rotating accent and no red on the date column', async ({ page }) => {
		await open(page);
		await expect(page.locator('#inscripciones .tk-item[data-acc]')).toHaveCount(0);
		const columns = await page
			.locator('#inscripciones .tk-when')
			.evaluateAll((dates) => dates.map((d) => [getComputedStyle(d).backgroundColor, getComputedStyle(d).color]));
		expect(columns).toHaveLength(6);
		expect(new Set(columns.map((column) => column.join())).size).toBe(1);
		// The signal red (#b7353e) is nowhere on the ticket.
		for (const [background, color] of columns) expect([background, color]).not.toContain('rgb(183, 53, 62)');
	});

	test('names the calendar link for what it does and keeps ".ics" in the title', async ({ page }) => {
		await open(page);
		const link = page.locator('#inscripciones-tres .tk-cal');
		await expect(link).toContainText('Guardar en mi calendario');
		await expect(link).toContainText('Google · Apple · Outlook');
		await expect(link).toHaveAttribute('title', /\.ics/);
		await expect(link).not.toContainText('.ics');
	});

	test('does not scroll the page sideways on a phone', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 800 });
		await open(page);
		await noSideScroll(page);
	});
});

test.describe('news front page', () => {
	test.use({ reducedMotion: 'reduce' });

	test('is a front page: a masthead, the newest as the lead story on the left and the next two stacked at its right', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page);
		const head = page.locator('#novedades header.section-head');
		await expect(head.getByRole('heading', { level: 2, name: 'Lo último' })).toBeVisible();
		await expect(head.locator('.news-mast-date time')).toHaveAttribute('datetime', '2026-10-28');
		const items = page.locator('#novedades .news-grid > li');
		await expect(items).toHaveCount(3);
		await expect(page.locator('#novedades .news-new')).toHaveCount(1);
		await expect(items.first().locator('.news-new')).toHaveText('Nuevo');
		for (const item of await items.all()) {
			await expect(item.locator('figure img')).toHaveCount(1);
			await expect(item.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}$/);
			await expect(item.getByText('Leer')).toBeVisible();
		}
		const [lead, a, b] = await items.evaluateAll((els) =>
			els.map((el) => {
				const { x, y, width, height } = el.getBoundingClientRect();
				return { x, y, width, height };
			}),
		);
		expect(a.x).toBeGreaterThan(lead.x + lead.width);
		expect(Math.abs(a.x - b.x)).toBeLessThan(2);
		expect(b.y).toBeGreaterThan(a.y + a.height - 1);
		expect(lead.width).toBeGreaterThan(a.width);
	});

	for (const theme of ['light', 'dark'] as const) {
		test(`stays readable in the ${theme} theme`, async ({ page }) => {
			await open(page);
			await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
			const pairs = await page.locator('#novedades .news-story').evaluateAll((links) =>
				links.map((link) => ({
					background: getComputedStyle(link.closest('section')!).backgroundColor,
					title: getComputedStyle(link.querySelector('.news-title')!).color,
				})),
			);
			for (const { background, title } of pairs) {
				expect(background).not.toBe(title);
				expect(background).not.toBe('rgba(0, 0, 0, 0)');
			}
		});
	}

	test('does not scroll the page sideways on a phone', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 800 });
		await open(page);
		await noSideScroll(page);
	});
});

test.describe('forum window', () => {
	test.use({ reducedMotion: 'reduce' });

	test('is an app window: title bar, chips with counts, composer, threads and a footer bar', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page);
		const app = page.locator('#foro .forum-app');
		await expect(app.locator('.forum-bar')).toContainText('foro · ASO Computación');
		const chips = app.getByRole('group', { name: 'Categorías del foro' }).getByRole('button');
		await expect(chips).toHaveText([/Todos\s*3/, /General\s*0/, /Materias\s*2/, /Propuestas\s*1/]);
		await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');
		await expect(app.locator('.forum-compose .new')).toHaveText(/\+ Nuevo hilo/);
		// The composer shows the first prompt (the section's own line), with no typing under reduced motion.
		await expect(app.locator('[data-forum-typed]')).toHaveText(
			'Pregunta sobre materias, propón talleres y arma equipo.',
		);
		await expect(app.locator('.forum-link .av').first()).toHaveText('M');
		const foot = app.locator('.forum-foot');
		await expect(foot).toContainText('3 hilos · 3 categorías');
		await expect(foot).toContainText('Ver todos los hilos');
		await expect(app.getByRole('link', { name: /Ver todos los hilos/ })).toHaveCount(1);
		// The "lone button" is gone: nothing but the footer leads to every thread.
		await expect(page.locator('#foro .forum-threads > .btn')).toHaveCount(0);
	});

	test('filters the threads by category and leaves an empty category off', async ({ page }) => {
		await open(page);
		const app = page.locator('#foro .forum-app');
		await expect(app.locator('.forum-list > li:visible')).toHaveCount(3);
		await expect(app.getByRole('button', { name: /General/ })).toBeDisabled();

		await app.getByRole('button', { name: /Propuestas/ }).click();
		await expect(app.locator('.forum-list > li:visible')).toHaveCount(1);
		await expect(app.getByRole('button', { name: /Propuestas/ })).toHaveAttribute('aria-pressed', 'true');
		await expect(app.getByRole('button', { name: /Todos/ })).toHaveAttribute('aria-pressed', 'false');
		await expect(app.locator('[data-forum-status]')).toHaveText('Mostrando 1 de 3 hilos');

		await app.getByRole('button', { name: /Materias/ }).click();
		await expect(app.locator('.forum-list > li:visible')).toHaveCount(2);
		await app.getByRole('button', { name: /Todos/ }).click();
		await expect(app.locator('.forum-list > li:visible')).toHaveCount(3);
	});

	test('keeps every thread, the composer and the footer as links to the forum on the admin', async ({ page }) => {
		await open(page);
		const forum = page.locator('#foro');
		const href = (await forum.getByRole('link', { name: /Entrar con Google/ }).getAttribute('href')) ?? '';
		expect(new URL(href).origin).toBe(admin.url);
		for (const link of await forum.locator('.forum-app a').all()) {
			await expect(link).toHaveAttribute('href', href);
			await expect(link).toHaveAttribute('target', '_blank');
			await expect(link).toHaveAttribute('rel', /noopener/);
		}
	});

	// The field clips its overflow (the typed prompt), so a focus ring drawn outside the link would be cut away: axe cannot
	// see that, so the ring must sit inside the field.
	test('the composer link shows its keyboard focus ring inside the field', async ({ page }) => {
		await open(page);
		const link = page.locator('#foro .field-link');
		await link.scrollIntoViewIfNeeded();
		// A script-driven focus only matches :focus-visible once the keyboard has been used, hence the Tab first.
		await page.keyboard.press('Tab');
		await link.focus();
		const ring = await link.evaluate((el) => {
			const style = getComputedStyle(el);
			return {
				focusVisible: el.matches(':focus-visible'),
				style: style.outlineStyle,
				width: parseFloat(style.outlineWidth),
				offset: parseFloat(style.outlineOffset),
			};
		});
		expect(ring.focusVisible).toBe(true);
		expect(ring.style).not.toBe('none');
		expect(ring.width).toBeGreaterThan(0);
		expect(ring.offset + ring.width).toBeLessThanOrEqual(0);
	});

	test('has a full-height sign-in ticket with numbered perks, categories and the Google stub at the foot', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page);
		const door = page.locator('#foro .forum-door');
		await expect(door.locator('.door-perks li')).toHaveText([
			'01Pregunta sobre materias',
			'02Propón talleres',
			'03Arma equipo',
		]);
		await expect(door.locator('.door-cats li')).toHaveText(['General', 'Materias', 'Propuestas']);
		const doorBox = await door.boundingBox();
		const appBox = await page.locator('#foro .forum-app').boundingBox();
		expect(doorBox && appBox && Math.abs(doorBox.y + doorBox.height - (appBox.y + appBox.height))).toBeLessThan(2);
		const stub = await door.locator('.forum-door-stub').boundingBox();
		expect(doorBox && stub && Math.abs(doorBox.y + doorBox.height - (stub.y + stub.height))).toBeLessThan(2);
	});

	test('does not scroll the page sideways on a phone', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 800 });
		await open(page);
		await noSideScroll(page);
		const app = await page.locator('#foro .forum-app').boundingBox();
		expect(app && app.x >= 0 && app.x + app.width <= 390).toBe(true);
	});

	test.describe('without JS', () => {
		test.use({ javaScriptEnabled: false });

		test('shows the whole window as static markup, without the dead chips', async ({ page }) => {
			await page.goto(site.url);
			const app = page.locator('#foro .forum-app');
			await expect(app.locator('.forum-list > li')).toHaveCount(3);
			await expect(app.locator('[data-forum-typed]')).toHaveText(/Pregunta sobre materias/);
			await expect(app.locator('.forum-foot')).toBeVisible();
			await expect(app.locator('.forum-tabs')).toBeHidden();
		});
	});
});

test.describe('motion', () => {
	test('the composer types the forum prompts when motion is allowed', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await open(page);
		const typed = page.locator('#foro [data-forum-typed]');
		await typed.scrollIntoViewIfNeeded();
		const seen = new Set<string>();
		for (let i = 0; i < 40; i++) {
			seen.add((await typed.textContent()) ?? '');
			await page.waitForTimeout(150);
		}
		expect(seen.size).toBeGreaterThan(3);
	});
});
