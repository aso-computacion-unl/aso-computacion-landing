import { expect, test, type Page, type Route } from '@playwright/test';
import { openRegistration, payload, structuredData, unlRegistration } from '../src/lib/admin-content/test-fixtures';
import type { PublicContent } from '../src/lib/admin-content/types';
import {
	readBuilt,
	buildSite,
	serveDirectory,
	startMockAdmin,
	type MockAdmin,
	type StaticSite,
} from './support/admin-site';
import { blockingViolations, day, drawn, event, instant, moving, open, overflow, withGraphics } from './support/page';

// Real builds of the landing against a mock admin: the posters of Inscripciones, whose only action links to the admin's
// event page (`/inscripciones/<slug>`, for both registration modes: the landing has no form), the live seats, the .ics
// link and the Event structured data. One file, serial: the builds share Astro's cache, so they must not overlap.
test.describe.configure({ mode: 'serial' });
test.use({ reducedMotion: 'reduce' });

const DAY = 86_400_000;
const calendar = (admin: string, slug: string) => `${admin}/api/public/events/${slug}/calendar.ics`;
const schedule = (offset: number, extra: Partial<ReturnType<typeof structuredData>> = {}) =>
	structuredData({
		startDate: `${day(offset)}T15:00:00-05:00`,
		endDate: `${day(offset)}T17:00:00-05:00`,
		...extra,
	});

const openEvent = (admin: string) =>
	event('taller-abierto', 'Taller abierto', 30, {
		registration: openRegistration({
			capacity: 40,
			deadline: instant(20),
			endpoint: `${admin}/api/public/events/taller-abierto/registrations`,
		}),
		calendarUrl: calendar(admin, 'taller-abierto'),
		structuredData: schedule(30),
	});
const unlEvent = (admin: string) =>
	event('charla-unl', 'Charla con cuenta UNL', 35, {
		type: 'charla',
		registration: unlRegistration({ url: `${admin}/inscripciones/charla-unl` }),
		calendarUrl: calendar(admin, 'charla-unl'),
		structuredData: schedule(35, { registrationUrl: `${admin}/inscripciones/charla-unl`, location: 'Auditorio' }),
	});
const freeEvent = (admin: string) =>
	event('taller-libre', 'Taller libre', 40, {
		calendarUrl: calendar(admin, 'taller-libre'),
		structuredData: schedule(40),
	});
// Its deadline passed although it is the nearest one.
const closedEvent = (admin: string) =>
	event('taller-cerrado', 'Taller cerrado', 28, {
		registration: openRegistration({
			deadline: instant(-2),
			endpoint: `${admin}/api/public/events/taller-cerrado/registrations`,
		}),
		calendarUrl: calendar(admin, 'taller-cerrado'),
		structuredData: schedule(28),
	});
const pastEvent = (admin: string) =>
	event('taller-pasado', 'Taller pasado', -20, {
		registration: openRegistration({ endpoint: `${admin}/api/public/events/taller-pasado/registrations` }),
		calendarUrl: calendar(admin, 'taller-pasado'),
		structuredData: schedule(-20),
	});
const bareEvent = () =>
	event('sin-extras', 'Evento sin extras', 50, { description: null, hora: null, lugar: null, para: null, photos: [] });

const registrationContent = (admin: string) =>
	payload({
		events: [
			openEvent(admin),
			unlEvent(admin),
			freeEvent(admin),
			closedEvent(admin),
			pastEvent(admin),
			event('sin-extras', 'Evento sin extras', 50),
		],
	});

// The same events from an admin that predates S8: none of the three keys.
const legacyContent = (admin: string) => {
	const content = registrationContent(admin);
	return {
		...content,
		events: content.events.map(({ registration: _r, calendarUrl: _c, structuredData: _s, ...rest }) => rest),
	};
};

// The same events, but their registration, UNL page and calendar links point at a host that is not the admin.
const EVIL = 'https://evil.example.test';
const foreignContent = (admin: string): PublicContent => {
	const content = registrationContent(admin);
	return {
		...content,
		events: content.events.map((item) => ({
			...item,
			registration: item.registration && {
				...item.registration,
				url: item.registration.url && `${EVIL}/inscripciones/${item.slug}`,
				endpoint: item.registration.endpoint && `${EVIL}/api/public/events/${item.slug}/registrations`,
			},
			calendarUrl: item.calendarUrl && `${EVIL}/api/public/events/${item.slug}/calendar.ics`,
		})),
	};
};

const CONTENT: Record<string, (admin: string) => unknown> = {
	// Five coming: three posters and two named in a line.
	main: registrationContent,
	legacy: legacyContent,
	foreign: foreignContent,
	empty: () => payload({ events: [event('viejo', 'Taller viejo', -20)] }),
	one: () => payload({ events: [bareEvent()] }),
	two: (admin) => payload({ events: [unlEvent(admin), freeEvent(admin)] }),
	three: (admin) => payload({ events: [openEvent(admin), unlEvent(admin), freeEvent(admin)] }),
};

interface Built {
	admin: MockAdmin;
	site: StaticSite;
	output: string;
	dir: string;
}
const built: Record<string, Built> = {};
const home = (name: string, path = '/') => `${built[name].site.url}${path}`;

test.beforeAll(async () => {
	test.setTimeout(420_000);
	for (const [name, content] of Object.entries(CONTENT)) {
		const admin = await startMockAdmin({ content });
		const { exitCode, output, outDir } = await buildSite(`registration-${name}`, {
			ADMIN_CONTENT_URL: `${admin.url}/api/public/content`,
		});
		expect(exitCode, output).toBe(0);
		built[name] = { admin, output, dir: outDir, site: await serveDirectory(outDir) };
	}
});
test.afterAll(async () => {
	await Promise.all(Object.values(built).flatMap(({ admin, site }) => [admin.close(), site.close()]));
});

const poster = (page: Page, slug: string) => page.locator(`#inscripciones .poster#evento-${slug}`);
const action = (page: Page, slug = 'taller-abierto') => poster(page, slug).locator('[data-enroll]');
const eventPage = (name: string, slug: string) => `${built[name].admin.url}/inscripciones/${slug}`;

const SEATS = '**/api/public/events/seats';
const answer = (events: unknown[]) => ({
	status: 200,
	contentType: 'application/json',
	headers: { 'access-control-allow-origin': '*' },
	body: JSON.stringify({ events }),
});
const seatsOf = (slug: string, capacity: number | null, registered: number, status = 'open') => ({
	slug,
	capacity,
	registered,
	seatsLeft: capacity === null ? null : Math.max(0, capacity - registered),
	status,
});
const seats = (page: Page, ...events: unknown[]) => page.route(SEATS, (route) => route.fulfill(answer(events)));

test.describe('what each poster shows', () => {
	test('an open-mode poster links to the admin event page, with the capacity and the deadline, and holds no form', async ({
		page,
	}) => {
		const challenges: string[] = [];
		page.on('request', (request) => {
			if (request.url().includes('challenges.cloudflare.com')) challenges.push(request.url());
		});
		await open(page, home('main'));
		const item = poster(page, 'taller-abierto');
		const link = item.getByRole('link', { name: /Inscribirme/ });
		await expect(link).toHaveAttribute('href', eventPage('main', 'taller-abierto'));
		await expect(link).not.toHaveAttribute('target', /.+/);
		// Without the seats, what the build knows: the capacity, and no count.
		await expect(item.locator('[data-left]')).toHaveText('40 cupos');
		for (const hook of ['[data-in]', '[data-bar]']) await expect(item.locator(hook)).toBeHidden();
		// The build saw the deadline 20 days away; the days left are counted from the visitor's clock.
		await expect(item.locator('[data-closes]')).toHaveText(/Cierra en (19|20) días/);
		await expect(item).toContainText('Sin cuenta');
		// The form lives in the admin: nothing in the section takes what someone types, and Cloudflare is never asked.
		await expect(page.locator('main :is(form, input, textarea, select)')).toHaveCount(0);
		expect(challenges).toEqual([]);
	});

	test('the links of a poster say which activity they are for, so a list of links tells them apart', async ({
		page,
	}) => {
		await open(page, home('main'));
		const names = await page.locator('#inscripciones .poster').evaluateAll((items) =>
			items.flatMap((item) => {
				const title = item.querySelector('h3')?.textContent?.trim() ?? '';
				return [...item.querySelectorAll('a[href]')].map((link) => ({
					title,
					name: (link.textContent ?? '').replace(/\s+/g, ' ').trim(),
				}));
			}),
		);
		expect(names.length).toBeGreaterThan(2);
		for (const { title, name } of names) expect(name).toContain(title);
		expect(new Set(names.map(({ name }) => name)).size).toBe(names.length);
	});

	test('a UNL-mode poster links to the same page and says the account it takes', async ({ page }) => {
		await open(page, home('main'));
		await expect(action(page, 'charla-unl')).toHaveAttribute('href', eventPage('main', 'charla-unl'));
		await expect(poster(page, 'charla-unl')).toContainText('@unl.edu.ec');
		await expect(poster(page, 'charla-unl').locator('[data-closes]')).toBeEmpty();
	});

	test('an activity without registration says the entry is free: no action, no seats, its calendar link', async ({
		page,
	}) => {
		await open(page, home('two'));
		const item = poster(page, 'taller-libre');
		await expect(item.locator('[data-end]')).toHaveText('Entrada libre');
		await expect(item.locator('[data-people], [data-enroll]')).toHaveCount(0);
		await expect(item.getByRole('link', { name: /Guardar en mi calendario/ })).toHaveAttribute(
			'href',
			calendar(built.two.admin.url, 'taller-libre'),
		);
	});

	test('an activity with only a name and a date leaves no hole', async ({ page }) => {
		await open(page, home('one'));
		const item = poster(page, 'sin-extras');
		await expect(item.locator('h3')).toHaveText('Evento sin extras');
		await expect(item.locator('.poster-why, .poster-photo, img')).toHaveCount(0);
		await expect(item.locator('.poster-where')).toHaveText(/^\s*[A-ZÁÉ][a-záé]+\.\s*$/);
		await expect(item).not.toContainText(/null|undefined/);
	});

	test('a passed deadline says so, offers no sign-up and gives the first place to one still open', async ({ page }) => {
		await open(page, home('main'));
		const item = poster(page, 'taller-cerrado');
		await expect(item.locator('[data-end]')).toHaveText('Inscripciones cerradas');
		await expect(item.getByRole('link', { name: /Inscribirme/ })).toHaveCount(0);
		await expect(page.locator('#inscripciones .poster').first()).toHaveId('evento-taller-abierto');
		await expect(page.locator('#inscripciones .poster').last()).toHaveId('evento-taller-cerrado');
	});

	test('a registration that expired after the build closes in the browser', async ({ page }) => {
		// The build saw an open deadline (20 days away); the visitor's clock is past it.
		await page.clock.setFixedTime(new Date(Date.now() + 25 * DAY));
		await open(page, home('main'));
		const item = poster(page, 'taller-abierto');
		await expect(item.locator('[data-end]')).toHaveText('Inscripciones cerradas');
		await expect(action(page)).toBeHidden();
		await expect(item.locator('[data-left], [data-takes]').locator('visible=true')).toHaveCount(0);
	});

	test('a past event is in Actividades, with no sign-up and no calendar', async ({ page }) => {
		await open(page, home('main'));
		await expect(page.locator('#evento-taller-pasado')).toHaveCount(0);
		const past = page.locator('[data-done-item="taller-pasado"]');
		await expect(past).toHaveCount(1);
		await expect(page.locator('#actividades a')).toHaveCount(0);
	});

	test('speaks English on the English home', async ({ page }) => {
		await seats(page, seatsOf('taller-abierto', 40, 5));
		await open(page, home('main', '/en/'));
		const item = poster(page, 'taller-abierto');
		await expect(item.locator('h3')).toHaveText('Taller abierto');
		await expect(action(page)).toHaveText(/Sign me up/);
		await expect(action(page)).toHaveAttribute('href', eventPage('main', 'taller-abierto'));
		await expect(item.locator('[data-left]')).toHaveText('35 spots left');
		await expect(item.locator('[data-in]')).toHaveText('5 have signed up');
		await expect(item.getByRole('link', { name: /Save to my calendar/ })).toBeVisible();
	});
});

test.describe('how many there are', () => {
	const inTheWall = (page: Page) => page.locator('#inscripciones .poster');

	test('with nothing coming the section asks for the next idea and the hero promises no activity', async ({ page }) => {
		await open(page, home('empty'));
		const section = page.locator('#inscripciones');
		await expect(section.getByRole('heading', { level: 2 })).toHaveText('Ahora no hay inscripciones abiertas.');
		await expect(section.getByRole('link')).toHaveCount(1);
		await expect(section.getByRole('link')).toHaveAttribute('href', `${built.empty.admin.url}/foro`);
		await expect(page.locator('.hero .next')).toHaveCount(0);
		await expect(page.locator('.hero-actions a').first()).toHaveAttribute('href', '#foro');
		await expect(page.locator('[data-site-nav] .site-action')).toHaveAttribute('href', '#foro');
	});

	test('one, two and three get a poster each; with five, the last two are named in a line', async ({ page }) => {
		for (const [name, count] of [
			['one', 1],
			['two', 2],
			['three', 3],
			['main', 3],
		] as const) {
			await open(page, home(name));
			await expect(inTheWall(page), name).toHaveCount(count);
			await expect(inTheWall(page).first(), name).toHaveClass(/is-lead/);
			await expect(page.locator('#inscripciones .later'), name).toHaveCount(name === 'main' ? 1 : 0);
		}
		await expect(page.locator('#inscripciones .later')).toHaveText(
			/^Después: Taller libre, .+; Evento sin extras, .+\.$/,
		);
		// The rest is in the admin's list.
		await expect(page.getByRole('link', { name: 'Ir a inscripciones' })).toHaveAttribute(
			'href',
			`${built.main.admin.url}/inscripciones`,
		);
	});

	for (const [width, gap] of [
		[1870, 20],
		[1440, 20],
		[768, 14],
		[390, 14],
		[320, 14],
	]) {
		test(`at ${width}px each one is a separate poster inside the margins`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			for (const name of ['one', 'two', 'three']) {
				await open(page, home(name));
				const boxes = await inTheWall(page).evaluateAll((items) =>
					items.map((item) => {
						const { left, right, top, bottom } = item.getBoundingClientRect();
						return { left, right, top, bottom, crops: item.scrollWidth > item.clientWidth + 1 };
					}),
				);
				for (const [i, a] of boxes.entries()) {
					expect(a.left, name).toBeGreaterThanOrEqual(12);
					expect(a.right, name).toBeLessThanOrEqual(width - 12);
					expect(a.crops, name).toBe(false);
					for (const b of boxes.slice(i + 1)) {
						const apart = Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
						expect(apart, `${name}, between posters`).toBeGreaterThanOrEqual(gap);
					}
				}
				expect(await overflow(page), name).toBe(0);
			}
		});
	}

	for (const [width, height] of [
		[1870, 917],
		[1440, 900],
		[390, 844],
	]) {
		test(`arriving at ${width}x${height} shows the title and the way in of the leading one`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			await seats(page, seatsOf('taller-abierto', 40, 27));
			await open(page, home('three'));
			await page.locator('[data-site-nav] nav a[href="#inscripciones"]').click();
			await expect(page.locator('#inscripciones h2')).toBeInViewport({ ratio: 1 });
			await expect(action(page)).toBeInViewport({ ratio: 1 });
		});
	}
});

test.describe('live seats', () => {
	test('asks the admin once at page load, as a plain GET with no credentials', async ({ page }) => {
		const requests: { method: string; cookie: string | undefined }[] = [];
		await page.route(SEATS, (route) => {
			requests.push({ method: route.request().method(), cookie: route.request().headers().cookie });
			return route.fulfill(answer([seatsOf('taller-abierto', 40, 5)]));
		});
		await open(page, home('main'));
		await expect(poster(page, 'taller-abierto').locator('[data-left]')).toHaveText('Quedan 35 cupos');
		expect(requests).toEqual([{ method: 'GET', cookie: undefined }]);
	});

	test('says what is left, how many signed up and fills the bar, each poster with its own', async ({ page }) => {
		await seats(page, seatsOf('taller-abierto', 40, 27), seatsOf('charla-unl', 60, 1));
		await open(page, home('main'));
		const first = poster(page, 'taller-abierto');
		await expect(first.locator('[data-left]')).toHaveText('Quedan 13 cupos');
		await expect(first.locator('[data-in]')).toHaveText('27 ya se inscribieron');
		await expect(first.locator('[data-bar]')).toBeVisible();
		expect(await first.locator('[data-bar] i').evaluate((bar) => bar.style.width)).toMatch(/^6[78]/);
		await expect(action(page)).toHaveAttribute('href', eventPage('main', 'taller-abierto'));
		await expect(poster(page, 'charla-unl').locator('[data-left]')).toHaveText('Quedan 59 cupos');
		await expect(poster(page, 'charla-unl').locator('[data-in]')).toHaveText('1 ya se inscribió');
		// The card of the hero says the same as its poster, when it is about the same activity.
		await open(page, home('two'));
		await expect(page.locator('[data-next-note]')).toHaveText('Quedan 59 cupos');
	});

	test('says when few are left, and the last one in the singular', async ({ page }) => {
		await seats(page, seatsOf('taller-abierto', 40, 38), seatsOf('charla-unl', 60, 59));
		await open(page, home('main'));
		await expect(poster(page, 'taller-abierto').locator('[data-left]')).toHaveText('Últimos 2 cupos');
		await expect(poster(page, 'charla-unl').locator('[data-left]')).toHaveText('Último cupo');
	});

	test('a full event says "Se llenó" where the button was and leaves the first place', async ({ page }) => {
		await seats(page, seatsOf('taller-abierto', 40, 40, 'full'), seatsOf('charla-unl', 60, 10));
		await open(page, home('three'));
		const item = poster(page, 'taller-abierto');
		await expect(item.locator('[data-end]')).toHaveText('Se llenó');
		await expect(item.locator('[data-in]')).toHaveText('40 ya se inscribieron');
		await expect(item.getByRole('link', { name: /Inscribirme/ })).toHaveCount(0);
		await expect(page.locator('#inscripciones .poster').first()).toHaveId('evento-charla-unl');
		await expect(page.locator('#inscripciones .poster').first()).toHaveClass(/is-lead/);
		await expect(page.locator('#inscripciones .poster').last()).toHaveId('evento-taller-abierto');
		await expect(item).not.toHaveClass(/is-lead/);
	});

	test('a closed event says "Inscripciones cerradas" and offers no sign-up action', async ({ page }) => {
		await seats(page, seatsOf('charla-unl', 60, 10, 'closed'));
		await open(page, home('main'));
		const item = poster(page, 'charla-unl');
		await expect(item.locator('[data-end]')).toHaveText('Inscripciones cerradas');
		for (const hook of ['[data-left]', '[data-in]', '[data-bar]']) await expect(item.locator(hook)).toBeHidden();
		await expect(item.getByRole('link', { name: /Inscribirme/ })).toHaveCount(0);
	});

	test('an event with no capacity says how many signed up, never how many are left', async ({ page }) => {
		await seats(page, seatsOf('charla-unl', null, 12));
		await open(page, home('main'));
		const item = poster(page, 'charla-unl');
		await expect(item.locator('[data-in]')).toHaveText('12 ya se inscribieron');
		for (const hook of ['[data-left]', '[data-bar]']) await expect(item.locator(hook)).toBeHidden();
		await expect(action(page, 'charla-unl')).toHaveAttribute('href', eventPage('main', 'charla-unl'));
	});

	for (const [name, handler] of [
		['the request fails', (route: Route) => route.abort()],
		['the admin answers with an error', (route: Route) => route.fulfill({ status: 503, body: '{}' })],
		[
			'the answer is not JSON',
			(route: Route) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '<html>' }),
		],
		[
			'the answer does not match the contract',
			(route: Route) =>
				route.fulfill(answer([{ slug: 'taller-abierto', capacity: 'muchos', registered: 1, status: 'open' }, null])),
		],
	] as const) {
		test(`when ${name} the poster keeps its capacity and its action, with no gap`, async ({ page }) => {
			await page.route(SEATS, handler);
			await open(page, home('main'));
			const item = poster(page, 'taller-abierto');
			await expect(item.locator('[data-left]')).toHaveText('40 cupos');
			for (const hook of ['[data-in]', '[data-bar]', '[data-end]']) {
				await expect(item.locator(hook)).toHaveCSS('display', 'none');
			}
			await expect(action(page)).toHaveAttribute('href', eventPage('main', 'taller-abierto'));
			await expect(action(page, 'charla-unl')).toHaveAttribute('href', eventPage('main', 'charla-unl'));
		});
	}

	test('a poster keeps its height when its seats arrive', async ({ page }) => {
		const height = () => poster(page, 'taller-abierto').evaluate((node) => node.getBoundingClientRect().height);
		let answerSeats: (() => void) | undefined;
		await page.route(SEATS, (route) => {
			answerSeats = () => void route.fulfill(answer([seatsOf('taller-abierto', 40, 27)])).catch(() => {});
		});
		await open(page, home('main'), 'load');
		const before = await height();
		answerSeats?.();
		await expect(poster(page, 'taller-abierto').locator('[data-in]')).toHaveText('27 ya se inscribieron');
		expect(await height()).toBe(before);
	});

	test('when the admin is slow the poster keeps its capacity and its link, and a late answer is ignored', async ({
		page,
	}) => {
		let late: (() => void) | undefined;
		await page.route(SEATS, (route) => {
			late = () => void route.fulfill(answer([seatsOf('taller-abierto', 40, 40, 'full')])).catch(() => {});
		});
		// Waits for the network to be idle, which only happens once the request gave up (4 s).
		await open(page, home('main'));
		late?.();
		await page.waitForTimeout(300);
		await expect(poster(page, 'taller-abierto').locator('[data-left]')).toHaveText('40 cupos');
		await expect(action(page)).toHaveAttribute('href', eventPage('main', 'taller-abierto'));
		await expect(poster(page, 'taller-abierto').locator('[data-end]')).toBeHidden();
	});
});

test.describe('calendar and structured data', () => {
	const ldEvents = async (page: Page) => {
		const texts = await page.locator('script[type="application/ld+json"]').allTextContents();
		return texts.map((text) => JSON.parse(text) as Record<string, unknown>).filter((data) => data['@type'] === 'Event');
	};

	test('links the .ics of every poster that has one', async ({ page }) => {
		await open(page, home('main'));
		for (const slug of ['taller-abierto', 'charla-unl', 'taller-cerrado']) {
			await expect(poster(page, slug).getByRole('link', { name: /Guardar en mi calendario/ })).toHaveAttribute(
				'href',
				calendar(built.main.admin.url, slug),
			);
		}
		await expect(page.locator('a[href$=".ics"]')).toHaveCount(3);
	});

	test('prints one Event per upcoming event that has schema values, with its registration as the offer', async ({
		page,
	}) => {
		await open(page, home('main'));
		const events = await ldEvents(page);
		// Page order is the timeline's: the furthest date first.
		expect(events.map((data) => data.name)).toEqual([
			'Taller libre',
			'Charla con cuenta UNL',
			'Taller abierto',
			'Taller cerrado',
		]);
		const [free, unl, opened, closed] = events;
		expect(opened).toMatchObject({
			'@context': 'https://schema.org',
			startDate: `${day(30)}T15:00:00-05:00`,
			endDate: `${day(30)}T17:00:00-05:00`,
			url: expect.stringMatching(/\/#evento-taller-abierto$/),
			location: { '@type': 'Place', name: 'Laboratorio' },
			eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
			organizer: { '@type': 'Organization' },
			inLanguage: 'es',
		});
		// Both modes register on the admin's event page.
		expect(opened.offers).toMatchObject({
			url: eventPage('main', 'taller-abierto'),
			price: '0',
			priceCurrency: 'USD',
		});
		expect(unl.offers).toMatchObject({ url: eventPage('main', 'charla-unl'), price: '0' });
		expect(unl.location).toMatchObject({ name: 'Auditorio' });
		expect(free).not.toHaveProperty('offers');
		// Its deadline passed: no registration is offered.
		expect(closed).not.toHaveProperty('offers');
		// The anchor of every event exists, the ones without a poster too; past ones have none.
		const ids = await page.locator('[id^="evento-"]').evaluateAll((nodes) => nodes.map((node) => node.id));
		expect(ids.sort()).toEqual([
			'evento-charla-unl',
			'evento-sin-extras',
			'evento-taller-abierto',
			'evento-taller-cerrado',
			'evento-taller-libre',
		]);
	});

	test('prints the English page in English', async ({ page }) => {
		await open(page, home('main', '/en/'));
		const events = await ldEvents(page);
		expect(events).toHaveLength(4);
		expect(events.find((data) => data.name === 'Taller abierto')).toMatchObject({
			inLanguage: 'en',
			url: expect.stringMatching(/\/en\/#evento-taller-abierto$/),
		});
	});

	test('an admin without the S8 keys builds the same posters with no registration, calendar or Event data', async ({
		page,
	}) => {
		await open(page, home('legacy'));
		await expect(poster(page, 'taller-abierto')).toHaveCount(1);
		await expect(page.locator('[data-enroll], [data-people], a[href$=".ics"]')).toHaveCount(0);
		expect(await ldEvents(page)).toEqual([]);
	});
});

test.describe('links on another origin than the admin', () => {
	test('the build says which events lost their links and shows no registration or calendar for them', async ({
		page,
	}) => {
		const { output } = built.foreign;
		for (const words of ['[registration]', 'taller-abierto', 'charla-unl', 'not on the admin origin']) {
			expect(output).toContain(words);
		}
		expect(built.main.output).not.toContain('not on the admin origin');
		await open(page, home('foreign'));
		await expect(page.locator('[data-enroll], [data-people], a[href$=".ics"]')).toHaveCount(0);
	});

	test('nothing of the foreign host reaches the page, the Event data included', async () => {
		for (const file of ['index.html', 'en/index.html']) {
			expect(await readBuilt(built.foreign.dir, file), file).not.toContain('evil.example.test');
		}
	});
});

test.describe('access', () => {
	test('the posters with live, full and closed seats have no serious or critical axe violations', async ({ page }) => {
		await seats(page, seatsOf('taller-abierto', 40, 40, 'full'), seatsOf('charla-unl', 60, 10));
		await open(page, home('main'));
		await expect(poster(page, 'taller-abierto').locator('[data-end]')).toHaveText('Se llenó');
		expect(await blockingViolations(page, '#inscripciones')).toEqual([]);
		for (const name of ['empty', 'one', 'two']) {
			await open(page, home(name));
			expect(await blockingViolations(page, '#inscripciones'), name).toEqual([]);
		}
	});

	test('every control is at least 44 px tall, and the action has a focus ring from the keyboard', async ({ page }) => {
		await open(page, home('main'));
		const small = await page
			.locator('#inscripciones')
			.locator('a:visible, button:visible')
			.evaluateAll((nodes) =>
				nodes
					.map((node) => ({ node: node.className || node.tagName, height: node.getBoundingClientRect().height }))
					.filter((control) => control.height < 44),
			);
		expect(small).toEqual([]);
		await page.locator('#inscripciones .go').focus();
		await page.keyboard.press('Tab');
		await expect(action(page)).toBeFocused();
		await expect(action(page)).toHaveCSS('outline-style', 'solid');
	});

	test.describe('without JavaScript', () => {
		test.use({ javaScriptEnabled: false });
		test('the posters still link to the admin', async ({ page }) => {
			await page.goto(home('main'));
			await expect(action(page)).toHaveAttribute('href', eventPage('main', 'taller-abierto'));
			await expect(action(page, 'charla-unl')).toHaveAttribute('href', eventPage('main', 'charla-unl'));
		});
	});

	test.describe('with motion', () => {
		test.use({ reducedMotion: 'no-preference' });
		test('the brackets hold the leading poster, also when another one takes its place', async ({ page }) => {
			test.setTimeout(90_000);
			await withGraphics(page);
			await seats(page, seatsOf('taller-abierto', 40, 40, 'full'), seatsOf('charla-unl', 60, 10));
			await open(page, home('three'));
			await moving(page);
			await page.locator('#inscripciones').evaluate((section) => section.scrollIntoView());
			await drawn(page);
			await expect(poster(page, 'charla-unl')).toHaveClass(/is-lead/);
			await expect
				.poll(
					async () => {
						const lead = (await poster(page, 'charla-unl').boundingBox())!;
						const pair = (await page.locator('[data-pair="signups"]').boundingBox())!;
						return Math.max(
							...(['x', 'y', 'width', 'height'] as const).map((side) => Math.abs(lead[side] - pair[side])),
						);
					},
					{ timeout: 20_000 },
				)
				.toBeLessThan(2);
		});
	});
});
