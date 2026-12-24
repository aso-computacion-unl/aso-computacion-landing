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

test.describe('forum band', () => {
	test.use({ reducedMotion: 'reduce' });

	test('puts the call and the Google sign-in at the left and the categories at the right', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page);
		const forum = page.locator('#foro');
		await expect(forum.getByRole('heading', { level: 2 })).toHaveText(/Pregunta,\s*propón,\s*arma equipo/);
		await expect(forum.getByRole('list', { name: 'Categorías del foro' }).locator('.forum-title')).toHaveText([
			'General',
			'Materias',
			'Propuestas',
		]);
		// Nothing invented is left: no example threads, no totals, no demo tag.
		await expect(forum).not.toContainText(/hilos ·|Estructuras de Datos/);
		await expect(forum.locator('.demo-tag')).toHaveCount(0);
		await expect(forum.locator('.forum-note')).toHaveText(
			'Sin registro: la primera vez se crea tu cuenta con tu correo @unl.edu.ec',
		);
		await expect(forum.getByRole('link', { name: /\+ Nuevo hilo/ })).toHaveCount(1);
		await expect(forum.getByRole('link', { name: /Ver todos los hilos/ })).toHaveCount(1);
		// The app window, its chips and composer, and the sign-in ticket are gone.
		await expect(forum.locator('.forum-app, [data-forum-chip], [data-forum-typed], .forum-door')).toHaveCount(0);
		const google = (await forum.getByRole('link', { name: /Entrar con Google/ }).boundingBox())!;
		const categories = (await forum.locator('.forum-list').boundingBox())!;
		expect(google.x + google.width).toBeLessThan(categories.x);
		expect(google.height).toBeGreaterThanOrEqual(44);
	});

	test('sends the sign-in, every category and both links to the forum on the admin, in a new tab', async ({ page }) => {
		await open(page);
		const forum = page.locator('#foro');
		const href = (await forum.getByRole('link', { name: /Entrar con Google/ }).getAttribute('href')) ?? '';
		expect(new URL(href).origin).toBe(admin.url);
		const links = await forum.getByRole('link').all();
		expect(links.length).toBe(6);
		for (const link of links) {
			await expect(link).toHaveAttribute('href', href);
			await expect(link).toHaveAttribute('target', '_blank');
			await expect(link).toHaveAttribute('rel', /noopener/);
			expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
		}
	});

	test('a category shows a white focus ring from the keyboard', async ({ page }) => {
		await open(page);
		const link = page.locator('#foro a.forum-link').first();
		await link.scrollIntoViewIfNeeded();
		// A script-driven focus only matches :focus-visible once the keyboard has been used, hence the Tab first.
		await page.keyboard.press('Tab');
		await link.focus();
		const ring = await link.evaluate((el) => {
			const style = getComputedStyle(el);
			return { visible: el.matches(':focus-visible'), style: style.outlineStyle, color: style.outlineColor };
		});
		expect(ring).toEqual({ visible: true, style: 'solid', color: 'rgb(255, 255, 255)' });
	});

	test('does not scroll the page sideways on a phone', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 800 });
		await open(page);
		await noSideScroll(page);
		const side = await page.locator('#foro .forum-side').boundingBox();
		expect(side && side.x >= 0 && side.x + side.width <= 390).toBe(true);
	});

	test.describe('without JS', () => {
		test.use({ javaScriptEnabled: false });

		test('shows the whole band as static markup', async ({ page }) => {
			await page.goto(site.url);
			const forum = page.locator('#foro');
			await expect(forum.locator('.forum-list > li')).toHaveCount(3);
			await expect(forum.getByRole('link', { name: /Entrar con Google/ })).toBeVisible();
			await expect(forum.getByRole('link', { name: /Ver todos los hilos/ })).toBeVisible();
		});
	});
});

test.describe('motion', () => {
	test('the forum call slides in and the categories rise as the band scrolls in', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page);
		await expect(page.locator('html')).toHaveAttribute('data-motion-ready', 'true');
		const band = page.locator('#foro');
		const line = band.locator('.forum-sl').first();
		// Before the band arrives, the first line waits off to the left, at full colour (no fade that would fail contrast).
		await expect(line).toHaveCSS('transform', /matrix\(1, 0, 0, 1, -\d/);
		await expect(line).toHaveCSS('opacity', '1');
		// In place once the band's centre passes 60% of the window.
		await band.evaluate((el) => el.scrollIntoView({ block: 'start' }));
		await expect(band.locator('.forum-list > li').last()).toHaveCSS('opacity', '1', { timeout: 6000 });
		await expect(line).toHaveCSS('transform', /none|matrix\(1, 0, 0, 1, 0, 0\)/, { timeout: 6000 });
	});
});
