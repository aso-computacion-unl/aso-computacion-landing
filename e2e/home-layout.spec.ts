import { expect, test, type Page } from '@playwright/test';

// The home opens with who we are, then the agenda (sign up, activities, news), then the forum and the board; it says its sizes once (one type scale, one
// size for every section title), never breaks a word across lines, and lists every activity on one track.
// The sections that hide when empty (Inscripciones, Novedades, Directiva, Redes) are checked only when they render.

const ORDER = [
	'nosotros',
	'inscripciones',
	'actividades',
	'novedades',
	'foro',
	'directiva',
	'faq',
	'ideas',
	'redes',
	'aliados',
];

const sectionIds = (page: Page) => page.evaluate((ids) => ids.filter((id) => document.getElementById(id)), ORDER);

test.describe('section order', () => {
	test('follows the story-first order, and the nav links follow the page', async ({ page }) => {
		await page.goto('/');
		const ids = await page.evaluate(() =>
			[...document.querySelectorAll('main > section[id]')].map((section) => section.id),
		);
		expect(ids).toEqual(['top', ...(await sectionIds(page))]);

		const hrefs = await page
			.locator('header .site-track a')
			.evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
		const anchors = hrefs.filter((href) => href.startsWith('#')).map((href) => href.slice(1));
		const positions = anchors.map((anchor) => ids.indexOf(anchor));
		expect(positions.every((position) => position > 0)).toBe(true);
		expect(positions).toEqual([...positions].sort((a, b) => a - b));
		// Novedades points to its own page: it sits between the activities and the forum, where the section is.
		if (hrefs.includes('/novedades')) {
			expect(hrefs.indexOf('/novedades')).toBeGreaterThan(hrefs.indexOf('#actividades'));
			expect(hrefs.indexOf('/novedades')).toBeLessThan(hrefs.indexOf('#foro'));
		}
	});

	test('the hero shortcuts point to sections that render, in the page order', async ({ page }) => {
		await page.goto('/');
		const links = page.getByRole('navigation', { name: 'Atajos' }).getByRole('link');
		const hrefs = await links.evaluateAll((items) => items.map((item) => item.getAttribute('href') ?? ''));
		expect(hrefs).toContain('#foro');
		for (const href of hrefs) await expect(page.locator(href)).toHaveCount(1);
		const ids = await page.evaluate(() =>
			[...document.querySelectorAll('main > section[id]')].map((section) => section.id),
		);
		const positions = hrefs.map((href) => ids.indexOf(href.slice(1)));
		expect(positions).toEqual([...positions].sort((a, b) => a - b));
	});

	test('the English page has the same shortcuts', async ({ page }) => {
		await page.goto('/en/');
		await expect(
			page.getByRole('navigation', { name: 'Shortcuts' }).getByRole('link', { name: 'Ask in the forum' }),
		).toHaveAttribute('href', '#foro');
	});
});

for (const width of [390, 768, 1440]) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 900 } });

		// The join title (the card that invites to propose), the forum's call and the FAQ title (05 · Blanco y tinta sets
		// both smaller) share the smaller section role; every other section title, the Inscripciones one included, is giant.
		// The hero headline is left out of the count: it fits its column.
		test('every section title has the same size and the page uses at most nine text sizes', async ({ page }) => {
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			const result = await page.evaluate(() => {
				const sizes = new Set<string>();
				document.querySelectorAll('main *').forEach((element) => {
					// The hero headline is sized to fit its column (container-relative), not by a role of the scale.
					if (element.closest('.hero-title')) return;
					const hasText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim());
					if (hasText) sizes.add(getComputedStyle(element).fontSize);
				});
				const smaller = '.join-title, #foro-title, #faq-title';
				const size = (h2: Element) => getComputedStyle(h2).fontSize;
				const titles = [...document.querySelectorAll(`main section[id] h2:not(${smaller})`)].map(size);
				const small = [...document.querySelectorAll(`main section[id] h2:is(${smaller})`)].map(size);
				return { sizes: [...sizes], titles, small };
			});
			expect(new Set(result.titles).size).toBe(1);
			expect(result.small.length).toBe(3);
			expect(new Set(result.small).size).toBe(1);
			expect(parseFloat(result.small[0])).toBeLessThan(parseFloat(result.titles[0]));
			expect(result.titles.length).toBeGreaterThan(3);
			expect(result.sizes.length, result.sizes.join(', ')).toBeLessThanOrEqual(9);
		});

		test('has no horizontal overflow and no word split across lines', async ({ page }) => {
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
			).toBe(0);
			const split = await page.evaluate(() => {
				const found: string[] = [];
				const walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
				for (let node = walk.nextNode(); node; node = walk.nextNode()) {
					const parent = node.parentElement;
					if (!parent?.offsetParent) continue;
					for (const match of (node.textContent ?? '').matchAll(/\S{4,}/g)) {
						const range = document.createRange();
						range.setStart(node, match.index ?? 0);
						range.setEnd(node, (match.index ?? 0) + match[0].length);
						const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
						if (rects.length > 1 && Math.abs(rects[0].top - rects[1].top) > 2) found.push(match[0]);
					}
				}
				return found;
			});
			expect(split).toEqual([]);
		});
	});
}

test.describe('polish', () => {
	test('Nosotros reads its title, then the pillars beside the photo, with no statement or facts', async ({ page }) => {
		await page.goto('/');
		const about = page.locator('#nosotros');
		await expect(about.locator('.eyebrow')).toContainText('Nosotros');
		await expect(about.locator('.file-tab')).toHaveCount(0);
		await expect(about.locator('[data-statement], .about-statement, .about-facts')).toHaveCount(0);
		await expect(about).not.toContainText('Representamos a quienes estudian');
		await expect(about).not.toContainText('Organización estudiantil');
		// The rotating word and the bento tiles are gone.
		await expect(about.locator('[data-manifesto], .rotor, .bento')).toHaveCount(0);
		const heading = about.getByRole('heading', { level: 2, name: 'Somos la ASO de Computación' });
		await expect(heading).toBeVisible();
		await expect(about.locator('.us-intro')).toHaveText('Estudiantes, comunidad y tu voz.');
		const pillars = about.locator('[data-us-item]');
		await expect(pillars).not.toHaveCount(0);
		for (const pillar of await pillars.all()) {
			await expect(pillar.getByRole('heading', { level: 3 })).not.toBeEmpty();
			await expect(pillar.locator('.us-text')).not.toBeEmpty();
		}
		const title = (await heading.boundingBox())!;
		const stage = (await about.locator('[data-us-stage]').boundingBox())!;
		expect(title.y + title.height).toBeLessThanOrEqual(stage.y);
	});

	test('the English page drops the statement too', async ({ page }) => {
		await page.goto('/en/');
		await expect(page.locator('#nosotros .eyebrow')).toContainText('About');
		await expect(page.locator('#nosotros .about-statement, #nosotros .about-facts')).toHaveCount(0);
	});

	test('the board does not list the roles twice, and Redes has no sticker', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('#directiva .role-chip')).toHaveCount(0);
		await expect(page.locator('#redes .social-sticker')).toHaveCount(0);
	});

	test('Ideas lists the four steps by title only', async ({ page }) => {
		await page.goto('/');
		const reasons = page.locator('#ideas [data-reason]');
		await expect(reasons).toHaveCount(4);
		for (const reason of await reasons.all()) await expect(reason.locator('p:not(.reason-num)')).toHaveCount(0);
	});

	for (const theme of ['light', 'dark']) {
		test(`Ideas is the sky band with navy ink in the ${theme} theme, its way in and at most six decorative photos`, async ({
			page,
		}) => {
			await page.addInitScript((value) => localStorage.setItem('aso-theme', value), theme);
			await page.goto('/');
			const ideas = page.locator('#ideas');
			await expect(ideas).toHaveCSS('background-color', 'rgb(43, 178, 228)');
			await expect(ideas).toHaveCSS('color', 'rgb(3, 34, 74)');
			await expect(ideas.getByRole('heading', { level: 2 })).toHaveText(/Tus ideas\s+también hacen\s+commit/);
			const way = ideas.getByRole('link', { name: /Envíanos tu idea/ });
			if ((await way.count()) > 0) {
				await expect(way).toHaveAttribute('href', /instagram\.com/);
				await expect(way).toHaveAttribute('target', '_blank');
			}
			// The caption, the photos and the tags are decoration.
			await expect(ideas.locator('.ideas-more')).toHaveAttribute('aria-hidden', 'true');
			expect(await ideas.locator('.ideas-fig').count()).toBeLessThanOrEqual(6);
		});
	}

	for (const [width, oneLine] of [
		[1440, true],
		[390, false],
	] as const) {
		test(`Redes lists every network as a row between hairlines, ${oneLine ? 'on one line' : 'the handle under the name'} at ${width}px`, async ({
			page,
		}) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/');
			const rows = page.locator('#redes [data-social]');
			test.skip((await rows.count()) === 0, 'the build has no socials');
			await expect(page.locator('#redes').getByRole('heading', { level: 2 })).toHaveText('Síguenos');
			for (const row of await rows.all()) {
				const link = row.getByRole('link');
				await expect(link).toHaveAttribute('target', '_blank');
				await expect(link).toHaveAttribute('rel', 'me noopener');
				const name = (await row.locator('.social-name').boundingBox())!;
				const about = (await row.locator('.social-about').boundingBox())!;
				if (oneLine) expect(name.x + name.width).toBeLessThanOrEqual(about.x);
				else expect(name.y + name.height).toBeLessThanOrEqual(about.y + 1);
			}
		});
	}

	test('an upcoming stop leaves hora / lugar / para to its ticket and shows its whole description', async ({
		page,
	}) => {
		await page.goto('/');
		const cards = page.locator('#actividades .trail-upcoming');
		test.skip((await cards.count()) === 0, 'the build has no upcoming activities');
		await expect(cards.locator('dl')).toHaveCount(0);
		// The stop may be the only place the description can be read: its link can go anywhere, and the ticket drops it.
		for (const card of await cards.all()) {
			const description = card.locator('.trail-text');
			if ((await description.count()) === 0) continue;
			expect(await description.evaluate((node) => getComputedStyle(node).webkitLineClamp)).toBe('none');
		}
	});

	test('the ribbon strip stays filled end to end on a wide screen while it slides one set', async ({ page }) => {
		await page.setViewportSize({ width: 1920, height: 900 });
		await page.goto('/');
		const { strip, track, set } = await page.evaluate(() => ({
			strip: document.querySelector('.ribbon')!.getBoundingClientRect().width,
			track: document.querySelector('.ribbon-track')!.scrollWidth,
			set: document.querySelector('.ribbon-track > ul')!.getBoundingClientRect().width,
		}));
		// The track slides one set to the left, so the copies after it must still cover the strip.
		expect(track - set).toBeGreaterThanOrEqual(strip);
	});

	test('every filter chip has something to filter', async ({ page }) => {
		await page.goto('/');
		const counts = await page
			.locator('#actividades [data-filter]:not([data-filter="all"]) .chip-count')
			.allTextContents();
		expect(counts.filter((count) => count.trim() === '0')).toEqual([]);
	});
});

test.describe('activities track', () => {
	test('lists every activity, none folded away, from the founding to what comes next', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('#actividades details, [data-history-more]')).toHaveCount(0);
		const stops = page.locator('#actividades [data-trail-item]');
		expect(await stops.count()).toBeGreaterThan(3);
		for (const stop of await stops.all()) {
			await stop.scrollIntoViewIfNeeded();
			await expect(stop).toBeVisible();
		}
	});

	test('a filter dims the stops of the other types and says how many match', async ({ page }) => {
		await page.goto('/');
		const chip = page.locator('#actividades [data-filter]:not([data-filter="all"])').first();
		const type = (await chip.getAttribute('data-filter'))!;
		await chip.click();
		await expect(chip).toHaveAttribute('aria-pressed', 'true');
		const other = page.locator(`#actividades [data-trail-item][data-type]:not([data-type="${type}"])`).first();
		await expect(other).toHaveClass(/\bis-dim\b/);
		await expect(page.locator(`#actividades [data-trail-item][data-type="${type}"]`).first()).not.toHaveClass(
			/\bis-dim\b/,
		);
		await expect(page.locator('#actividades [data-filter-status]')).not.toBeEmpty();
		await page.locator('#actividades [data-filter="all"]').click();
		await expect(page.locator('#actividades .is-dim')).toHaveCount(0);
	});

	test.describe('without JS', () => {
		test.use({ javaScriptEnabled: false });

		test('every stop is in the page and the chips, which need the script, are not', async ({ page }) => {
			await page.goto('/');
			await expect(page.locator('#actividades [data-filters]')).toBeHidden();
			const stops = page.locator('#actividades [data-trail-item]');
			await stops.last().scrollIntoViewIfNeeded();
			await expect(stops.last()).toBeVisible();
			await expect(stops.first()).toBeVisible();
		});
	});
});

// The footer (05 · Blanco y tinta): the legal line and the credit over «ASO COMPUTACIÓN» as wide as the page.
test.describe('footer', () => {
	test.use({ reducedMotion: 'reduce' });

	for (const width of [320, 390, 1440]) {
		test(`the wordmark spans the page without widening it at ${width}px`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			const footer = page.getByRole('contentinfo');
			await expect(footer.getByRole('link', { name: 'Privacidad' })).toBeVisible();
			await expect(footer.getByRole('list', { name: 'Contacto del autor' }).getByRole('link')).toHaveCount(4);
			await expect(footer).toContainText('$ whoami');
			const mark = footer.locator('[data-foot-word]');
			await expect(mark).toHaveAttribute('aria-hidden', 'true');
			const { box, inner } = await mark.evaluate((node) => {
				const words = [...node.children].map((child) => child.getBoundingClientRect());
				return { box: node.getBoundingClientRect().width, inner: words.at(-1)!.right - words[0].left };
			});
			expect(inner).toBeLessThanOrEqual(box);
			expect(inner).toBeGreaterThan(box * 0.9);
			expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
		});
	}
});

test('with motion the letters of the wordmark wait below their line and are in place when the page ends', async ({
	page,
}) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-motion-ready', 'true');
	const last = page.locator('[data-foot-word] .foot-ch').last();
	await expect(last).toHaveCSS('transform', /matrix\(1, 0, 0, 1, 0, [1-9]/);
	await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
	await expect(last).toHaveCSS('transform', /none|matrix\(1, 0, 0, 1, 0, 0\)/);
});

// WCAG 1.4.10 asks for no sideways scrolling at 320 px, and the touch bar of the page is 44 px.
test.describe('small screens', () => {
	test.use({ viewport: { width: 320, height: 640 } });

	for (const path of ['/', '/en/']) {
		test(`${path} does not scroll sideways at 320px`, async ({ page }) => {
			await page.goto(path);
			await page.evaluate(() => document.fonts.ready);
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			expect(overflow).toBeLessThanOrEqual(0);
		});
	}
});

for (const width of [390, 1440]) {
	test.describe(`controls at ${width}px`, () => {
		test.use({ viewport: { width, height: 900 } });

		test('every visible link and button is a 44 px target, except the ones inside a line of text', async ({ page }) => {
			await page.goto('/');
			await page.evaluate(() => document.fonts.ready);
			const small = await page.evaluate(() =>
				[
					...document.querySelectorAll<HTMLElement>(
						'header a, header button, main a, main button, main summary, footer a',
					),
				]
					.filter((node) => {
						const style = getComputedStyle(node);
						const box = node.getBoundingClientRect();
						// The skip link is 1 px until it takes focus; a link that is part of a sentence is inline.
						return box.width > 1 && style.display !== 'inline' && style.visibility !== 'hidden';
					})
					.map((node) => ({
						control: `${node.tagName.toLowerCase()}.${String(node.className).split(' ')[0]} "${(node.textContent ?? '').trim().slice(0, 24)}"`,
						width: Math.round(node.getBoundingClientRect().width),
						height: Math.round(node.getBoundingClientRect().height),
					}))
					.filter((control) => control.width < 44 || control.height < 44),
			);
			expect(small).toEqual([]);
		});
	});
}

test.describe('hero mini ticket and ribbon', () => {
	test('the mini ticket links to the ticket of the nearest activity, which is on the page', async ({ page }) => {
		await page.goto('/');
		const mini = page.locator('#top .hero-mini');
		test.skip((await mini.count()) === 0, 'the build has no upcoming activities');
		const href = await mini.getAttribute('href');
		expect(href).toMatch(/^#inscripciones-/);
		await expect(page.locator(`#inscripciones ${href}`)).toHaveCount(1);
		// The nearest one: the first ticket of the section.
		expect(await page.locator('#inscripciones .tk-item').first().getAttribute('id')).toBe(href!.slice(1));
	});

	test('only the first set of the ribbon is reachable; its copies are hidden and inert', async ({ page }) => {
		await page.goto('/');
		const sets = page.locator('.ribbon-track > ul');
		expect(await sets.count()).toBeGreaterThan(1);
		await expect(sets.first()).not.toHaveAttribute('aria-hidden', /.*/);
		for (const copy of (await sets.all()).slice(1)) {
			await expect(copy).toHaveAttribute('aria-hidden', 'true');
			await expect(copy).toHaveAttribute('inert', '');
		}
		const links = page.getByRole('region', { name: 'Avisos' }).getByRole('link');
		await expect(links).toHaveCount(await sets.first().locator('a').count());
		for (const link of await links.all()) {
			const href = (await link.getAttribute('href'))!;
			if (href.startsWith('#')) await expect(page.locator(href)).toHaveCount(1);
			expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(52);
		}
		// Tab from the last reachable link leaves the ribbon: the copies take no focus.
		const count = await links.count();
		await links.nth(count - 1).focus();
		await page.keyboard.press('Tab');
		expect(await page.evaluate(() => Boolean(document.activeElement?.closest('.ribbon')))).toBe(false);
	});

	test('the ribbon pauses under the pointer', async ({ page }) => {
		await page.goto('/');
		await page.locator('.ribbon').hover();
		await expect(page.locator('.ribbon-track')).toHaveCSS('animation-play-state', 'paused');
	});

	test('the ribbon stands still with reduced motion', async ({ browser }) => {
		const context = await browser.newContext({ reducedMotion: 'reduce' });
		const page = await context.newPage();
		await page.goto('/');
		const track = page.locator('.ribbon-track');
		await expect(track).toHaveCSS('animation-name', 'none');
		const before = await track.boundingBox();
		await page.waitForTimeout(600);
		expect(await track.boundingBox()).toEqual(before);
		await context.close();
	});
});

// Nosotros: a framed photo beside the pillars. With motion on a wide screen the stage pins and the pillars take turns
// (one on screen at a time, the photo crossfading); reduced motion and phones keep every pillar in the page, one under
// the other.
test.describe('the Nosotros stage', () => {
	const pillars = (page: Page) => page.locator('#nosotros [data-us-item]');
	// How far the pillar's word sits from the top of its mask: 0 once it has risen in.
	const wordLift = (page: Page, index: number) =>
		pillars(page)
			.nth(index)
			.locator('.us-word .us-ln > span')
			.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).m42);

	test.describe('on a wide screen with motion', () => {
		test.use({ viewport: { width: 1440, height: 900 } });

		test('pins and turns the pillars one at a time, every one of them coming into view', async ({ page }) => {
			await page.goto('/');
			await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
			await expect(page.locator('#nosotros')).toHaveClass(/\bis-pin\b/);
			const count = await pillars(page).count();
			expect(count).toBeGreaterThan(1);
			// The pillars share one place.
			const tops = await pillars(page).evaluateAll((items) =>
				items.map((item) => Math.round(item.getBoundingClientRect().top)),
			);
			expect(new Set(tops).size).toBe(1);
			// Scroll through the pin, noting which pillar's word is risen in and what the counter says.
			const spacer = page.locator('#nosotros .pin-spacer');
			await expect(spacer).toHaveCount(1);
			const { top, height } = await spacer.evaluate((node) => ({
				top: node.getBoundingClientRect().top + scrollY,
				height: node.getBoundingClientRect().height,
			}));
			const counters = new Set<string>();
			const risen = new Set<number>();
			for (let y = top - 200; y <= top + height; y += 150) {
				await page.evaluate((at) => window.scrollTo({ top: at, behavior: 'instant' }), y);
				await page.waitForTimeout(250);
				counters.add((await page.locator('#nosotros [data-us-at]').textContent()) ?? '');
				for (let index = 0; index < count; index += 1) if (Math.abs(await wordLift(page, index)) < 1) risen.add(index);
			}
			await page.waitForTimeout(800);
			for (let index = 0; index < count; index += 1) if (Math.abs(await wordLift(page, index)) < 1) risen.add(index);
			expect([...risen].sort()).toEqual([...Array(count).keys()]);
			expect([...counters].filter(Boolean).sort()).toEqual(
				[...Array(count).keys()].map((index) => String(index + 1).padStart(2, '0')),
			);
		});
	});

	// The narrowest and shortest screen that pins (PIN_QUERY in editorial-motion.ts): the stage pins in its two columns,
	// the same 64rem where global.css lays them out, and the copy of every pillar shows inside the viewport.
	test.describe('at the smallest screen that pins', () => {
		test.use({ viewport: { width: 1024, height: 800 } });

		test('pins in two columns with every pillar inside the viewport', async ({ page }) => {
			await page.goto('/');
			await page.waitForFunction(() => document.documentElement.dataset.motionReady === 'true');
			await expect(page.locator('#nosotros')).toHaveClass(/\bis-pin\b/);
			const media = (await page.locator('#nosotros .us-media').boundingBox())!;
			const copy = (await page.locator('#nosotros .us-copy').boundingBox())!;
			expect(copy.x).toBeGreaterThanOrEqual(media.x + media.width);
			// Scroll to where the stage is held, then check each pillar's whole box against the viewport.
			const start = await page
				.locator('#nosotros .pin-spacer')
				.evaluate((node) => node.getBoundingClientRect().top + scrollY - innerHeight * 0.15);
			await page.evaluate((at) => window.scrollTo({ top: at + 10, behavior: 'instant' }), start);
			await page.waitForTimeout(250);
			const boxes = await pillars(page).evaluateAll((items) =>
				items.map((item) => {
					const box = item.getBoundingClientRect();
					return { top: box.top, bottom: box.bottom };
				}),
			);
			for (const box of boxes) {
				expect(box.top).toBeGreaterThanOrEqual(0);
				expect(box.bottom).toBeLessThanOrEqual(800);
			}
		});
	});

	for (const [label, options] of [
		['with reduced motion', { reducedMotion: 'reduce' as const, viewport: { width: 1440, height: 900 } }],
		['on a phone', { viewport: { width: 390, height: 844 } }],
	] as const) {
		test.describe(label, () => {
			test.use(options);

			test('is static: no pin, the pillars one under the other, all in the page', async ({ page }) => {
				await page.goto('/');
				await page.waitForTimeout(1500);
				await expect(page.locator('#nosotros')).not.toHaveClass(/\bis-pin\b/);
				await expect(page.locator('#nosotros .pin-spacer')).toHaveCount(0);
				const boxes = await pillars(page).evaluateAll((items) =>
					items.map((item) => {
						const box = item.getBoundingClientRect();
						return { top: box.top, bottom: box.bottom };
					}),
				);
				for (let index = 1; index < boxes.length; index += 1)
					expect(boxes[index].top).toBeGreaterThanOrEqual(boxes[index - 1].bottom - 1);
				for (let index = 0; index < boxes.length; index += 1) expect(await wordLift(page, index)).toBe(0);
			});
		});
	}
});

// Directiva and FAQ follow 05 · Blanco y tinta: the board is a grid of portraits with the name and the role under each
// and the count in the cell after the last one; the FAQ title sits at the left of the questions on a wide screen.
test.describe('Directiva and FAQ', () => {
	test.use({ reducedMotion: 'reduce' });

	test('the board shows every member as a portrait, name and role, four a row, then how many they are', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');
		const board = page.locator('#directiva');
		await expect(board.getByRole('heading', { level: 2, name: 'Quienes te representan' })).toBeVisible();
		const members = board.getByRole('listitem');
		const count = await members.count();
		expect(count).toBeGreaterThan(0);
		for (const member of await members.all()) {
			await expect(member.getByRole('img')).toHaveAttribute('alt', /\S/);
			await expect(member.locator('.board-name')).not.toBeEmpty();
			await expect(member.locator('.board-role')).not.toBeEmpty();
		}
		// The count is decoration (the heading says who they are), in the cell after the last portrait.
		const total = board.locator('.board-total');
		await expect(total).toHaveAttribute('aria-hidden', 'true');
		await expect(total.locator('b')).toHaveText(String(count));
		const lefts = await board
			.locator('.board-grid > li')
			.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().left)));
		expect(new Set(lefts.slice(0, 4)).size).toBe(4);
		if (count >= 4) expect(lefts[4]).toBe(lefts[0]);
		// The "git show" panels and their hints are gone; nothing in the board takes focus.
		await expect(board.locator('[data-member], .show, .hint, [tabindex]')).toHaveCount(0);
	});

	for (const [width, beside] of [
		[1440, true],
		[390, false],
	] as const) {
		test(`at ${width}px the FAQ title is ${beside ? 'at the left of' : 'over'} the questions`, async ({ page }) => {
			await page.setViewportSize({ width, height: 900 });
			await page.goto('/');
			const faq = page.locator('#faq');
			const title = (await faq.getByRole('heading', { level: 2 }).boundingBox())!;
			const list = (await faq.locator('.faq-list').boundingBox())!;
			if (beside) {
				expect(title.x + title.width).toBeLessThanOrEqual(list.x);
				expect(Math.abs(title.y - list.y)).toBeLessThan(80);
			} else expect(title.y + title.height).toBeLessThanOrEqual(list.y);
		});
	}
});
