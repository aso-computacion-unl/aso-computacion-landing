import { expect, test, type Page } from '@playwright/test';
import { drawn, moving, scrollTo } from './support/page';

// What moves on the home, and only with the scroll: the hero that opens into the photo and the two phones that go through
// the product. What the hero draws at each point is a pure function with its own unit tests
// (src/lib/isotype/story.test.ts); here, the page that plays it.

const pinned = (page: Page) =>
	page.evaluate(() => document.querySelector<HTMLElement>('.story')!.offsetHeight - window.innerHeight);

interface Box {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

// What the hero shows now. `window` is the part of the photo that is open, on the screen.
const hero = (page: Page) =>
	page.evaluate(() => {
		const one = (selector: string) => document.querySelector<HTMLElement>(`.story ${selector}`)!;
		const box = (selector: string): Box => {
			const { left, top, right, bottom } = one(selector).getBoundingClientRect();
			return { left, top, right, bottom };
		};
		const photo = getComputedStyle(one('.story-photo'));
		const [top, right, bottom, left] = (photo.clipPath.match(/[\d.]+(?=px)/g) ?? []).map(Number);
		return {
			words: Number(getComputedStyle(one('h1')).opacity),
			title: Number(getComputedStyle(one('.story-title')).opacity),
			photo: photo.visibility === 'visible',
			window: { left, top, right: window.innerWidth - right, bottom: window.innerHeight - bottom } as Box,
			titleBox: box('.story-title'),
			leftBracket: box('[data-part="left"] use'),
			rightBracket: box('[data-part="right"] use'),
			// Everything the scroll writes on the page.
			written: [...document.querySelectorAll('.story [style]')].map((el) => el.getAttribute('style')).join('\n'),
		};
	});

// Where a phone demo is pinned: the section on a wide screen, its own track on a phone.
const demoTrack = (page: Page, id: string) =>
	page.locator(`#${id}`).evaluate((section) => {
		const own = section.querySelector<HTMLElement>('.demo-track')!;
		const track = own.offsetHeight ? own : (section as HTMLElement);
		return {
			top: track.getBoundingClientRect().top + window.scrollY,
			length: track.offsetHeight - window.innerHeight,
			lead: window.innerHeight * 0.25,
		};
	});

// Which step is on, and how every part of the phone is drawn.
const demo = (page: Page, id: string) =>
	page.locator(`#${id}`).evaluate((section) => ({
		on: [...section.querySelectorAll('.demo-steps li')].flatMap((step, i) =>
			step.classList.contains('is-on') ? [i] : [],
		),
		phone: [...section.querySelectorAll('.phone *')]
			.map((el) => {
				const { opacity, transform, height, backgroundColor } = getComputedStyle(el);
				return [opacity, transform, height, backgroundColor].join(' ');
			})
			.join('\n'),
	}));

// The end of each demo: the seat is saved, and the best answer is first.
async function showsResults(page: Page, ids = ['inscripciones', 'foro']) {
	if (ids.includes('inscripciones')) {
		await expect(page.locator('#inscripciones .ph-btn.is-ok')).toHaveCSS('opacity', '1');
		await expect(page.locator('#inscripciones .ph-btn.is-google')).toHaveCSS('opacity', '0');
	}
	if (ids.includes('foro')) {
		const [other, best] = await page
			.locator('#foro .ph-replies li')
			.evaluateAll((replies) => replies.map((reply) => reply.getBoundingClientRect().top));
		expect(best).toBeLessThan(other);
		await expect(page.locator('#foro .is-best b')).toHaveCSS('opacity', '1');
	}
}

for (const [width, height] of [
	[1440, 900],
	[390, 844],
]) {
	test.describe(`at ${width}x${height}`, () => {
		test.use({ viewport: { width, height } });

		test('the hero opens into the photo with the scroll, and the same going down and up', async ({ page }) => {
			await page.goto('/', { waitUntil: 'networkidle' });
			await moving(page);
			const length = await pinned(page);
			expect(length).toBeGreaterThan(height / 2);
			const stops = Array.from({ length: 21 }, (_, i) => Math.round((length * i) / 20));
			const down: string[] = [];
			let open = 0;
			for (const y of stops) {
				await scrollTo(page, y);
				const now = await hero(page);
				// One thing at a time: the headline is gone before the title of the photo arrives.
				expect(Math.min(now.words, now.title), `at ${y}px`).toBe(0);
				if (now.photo) {
					const wide = now.window.right - now.window.left;
					expect(wide, `the photo at ${y}px`).toBeGreaterThanOrEqual(open);
					open = wide;
				}
				down.push(now.written);
			}
			expect(new Set(down).size).toBeGreaterThan(stops.length / 2);
			for (const [i, y] of [...stops.entries()].reverse()) {
				await scrollTo(page, y);
				expect((await hero(page)).written, `back at ${y}px`).toBe(down[i]);
			}
		});

		test('it starts with the headline alone and ends with the photo whole, held by the brackets', async ({ page }) => {
			await page.goto('/', { waitUntil: 'networkidle' });
			await moving(page);
			expect(await hero(page)).toMatchObject({ words: 1, title: 0, photo: false });
			await scrollTo(page, await pinned(page));
			const end = await hero(page);
			expect(end).toMatchObject({ words: 0, title: 1, photo: true });
			await expect(page.locator('.story-title')).toHaveText('Aquí cabemos todos.');
			const { window: photo, titleBox, leftBracket, rightBracket } = end;
			expect(photo.right - photo.left).toBeGreaterThan(width * 0.7);
			expect(photo.left).toBeGreaterThan(0);
			expect(photo.right).toBeLessThan(width);
			expect(photo.bottom).toBeLessThan(height);
			expect(photo.top).toBeGreaterThanOrEqual(titleBox.bottom);
			// One bracket at each corner, whole on the screen.
			expect(leftBracket.left).toBeLessThan(photo.left);
			expect(leftBracket.top).toBeLessThan(photo.top);
			expect(leftBracket.left).toBeGreaterThanOrEqual(0);
			expect(rightBracket.right).toBeGreaterThan(photo.right);
			expect(rightBracket.bottom).toBeGreaterThan(photo.bottom);
			expect(rightBracket.right).toBeLessThanOrEqual(width);
		});

		for (const id of ['inscripciones', 'foro']) {
			test(`the phone of #${id} goes through its three steps with the scroll, and back`, async ({ page }) => {
				await page.goto('/', { waitUntil: 'networkidle' });
				await moving(page);
				const { top, length, lead } = await demoTrack(page, id);
				const stops = Array.from({ length: 13 }, (_, i) => Math.round(top - lead + ((length + lead) * i) / 12));
				const down: Awaited<ReturnType<typeof demo>>[] = [];
				for (const y of stops) {
					await scrollTo(page, y);
					down.push(await demo(page, id));
					// Pinned: the whole phone is on the screen while it plays.
					if (y > top + length * 0.1 && y < top + length * 0.9)
						await expect(page.locator(`#${id} .phone`)).toBeInViewport({ ratio: 1 });
				}
				const steps = down.map(({ on }) => on);
				for (const on of steps) expect(on).toHaveLength(1);
				expect(steps.flat()).toEqual([...steps.flat()].sort());
				expect(new Set(steps.flat())).toEqual(new Set([0, 1, 2]));
				await showsResults(page, [id]);
				for (const [i, y] of [...stops.entries()].reverse()) {
					await scrollTo(page, y);
					expect(await demo(page, id), `back at ${y}px`).toEqual(down[i]);
				}
			});
		}
	});
}

test('nothing changes while the visitor is still', async ({ page }) => {
	await page.goto('/', { waitUntil: 'networkidle' });
	await moving(page);
	// The mark opens once, when it is first seen; from then on only the scroll moves it.
	await expect.poll(() => page.locator('.mark-hero').evaluate((mark) => mark.classList.contains('opens'))).toBe(true);
	await page
		.locator('.mark-hero')
		.evaluate((mark) => Promise.all(mark.getAnimations({ subtree: true }).map(({ finished }) => finished)));
	await scrollTo(page, (await pinned(page)) / 2);
	const before = await hero(page);
	await page.waitForTimeout(800);
	expect(await hero(page)).toEqual(before);
	const { top, length } = await demoTrack(page, 'foro');
	await scrollTo(page, top + length / 2);
	const phone = await demo(page, 'foro');
	await page.waitForTimeout(800);
	expect(await demo(page, 'foro')).toEqual(phone);
});

test('the title of the photo fits a small phone, clear of the header and of the photo, in both languages', async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 568 });
	for (const path of ['/', '/en/']) {
		await page.goto(path, { waitUntil: 'networkidle' });
		await moving(page);
		await scrollTo(page, await pinned(page));
		const { title, titleBox, window: photo } = await hero(page);
		const header = (await page.locator('[data-site-nav]').boundingBox())!;
		expect(title, path).toBe(1);
		expect(titleBox.top, path).toBeGreaterThanOrEqual(header.height);
		expect(titleBox.bottom, path).toBeLessThanOrEqual(photo.top);
		expect(
			await page.locator('.story-title').evaluate((el) => el.scrollWidth - el.clientWidth),
			path,
		).toBeLessThanOrEqual(0);
	}
});

test('the hero yields to someone who scrolls before the motion is ready', async ({ page }) => {
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route('**/_astro/*.js', async (route) => {
		await held;
		await route.continue();
	});
	await page.goto('/', { waitUntil: 'commit' });
	await expect(page.locator('h1')).toBeVisible();
	await page.mouse.move(700, 500);
	await page.mouse.wheel(0, 900);
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
	release();
	await moving(page);
	await drawn(page);
	expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(400);
	expect(await hero(page)).toMatchObject({ words: 0, photo: true });
});

test('a link of the header lands clear of the header, from the top and from below', async ({ page }) => {
	await page.goto('/');
	await moving(page);
	const nav = page.locator('[data-site-nav]');
	const { height } = (await nav.boundingBox())!;
	for (const id of ['inscripciones', 'directiva', 'foro']) {
		await nav.locator(`nav a[href="#${id}"]`).click();
		const top = () => page.locator(`#${id} h2`).evaluate((heading) => heading.getBoundingClientRect().top);
		await expect.poll(top, { timeout: 8000 }).toBeLessThan(400);
		await page.waitForTimeout(400);
		expect(await top(), id).toBeGreaterThanOrEqual(height);
	}
});

test.describe('without the motion', () => {
	// The hero whole, the photo and its title under it, and each phone at its result with its three steps.
	const complete = async (page: Page) => {
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/);
		for (const selector of ['.hero h1', '.hero-foot', '.mark-hero', '.story-title', '.story-photo img'])
			await expect(page.locator(selector)).toBeVisible();
		await expect(page.locator('.mark-hero')).toHaveCSS('opacity', '1');
		await expect(page.locator('.story-title')).toHaveCSS('opacity', '1');
		const [hero, title, photo] = await Promise.all(
			['.hero', '.story-title', '.story-photo img'].map(async (at) => (await page.locator(at).boundingBox())!),
		);
		expect(title.y).toBeGreaterThanOrEqual(hero.y + hero.height - 1);
		expect(photo.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
		expect(photo.height).toBeGreaterThan(100);
		for (const id of ['inscripciones', 'foro']) {
			await expect(page.locator(`#${id} .demo-steps li`)).toHaveCount(3);
			for (const step of await page.locator(`#${id} .demo-steps li`).all()) {
				await expect(step).toBeVisible();
				await expect(step).toHaveCSS('opacity', '1');
			}
		}
		await showsResults(page);
	};

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });
		for (const [width, height] of [
			[1440, 900],
			[390, 844],
		]) {
			test(`the page is still and complete at ${width}x${height}`, async ({ page }) => {
				await page.setViewportSize({ width, height });
				await page.goto('/', { waitUntil: 'networkidle' });
				await complete(page);
				await scrollTo(page, 600);
				await expect(page.locator('.hero h1')).not.toHaveAttribute('style', /.+/);
				await complete(page);
			});
		}
	});

	test('a phone held sideways gets the still page', async ({ page }) => {
		await page.setViewportSize({ width: 844, height: 390 });
		await page.goto('/', { waitUntil: 'networkidle' });
		await complete(page);
	});

	test.describe('without JavaScript', () => {
		test.use({ javaScriptEnabled: false });
		test('the page is complete: the photo, the results, every activity and the questions', async ({ page }) => {
			await page.goto('/');
			await complete(page);
			const activities = page.locator('#actividades .done-item');
			await expect(activities).not.toHaveCount(0);
			// The older ones open with the browser's own control.
			const older = page.locator('#actividades .done-older summary');
			if (await older.count()) await older.click();
			for (const activity of await activities.all()) await expect(activity).toBeVisible();
			const question = page.locator('#faq details').first();
			await question.locator('summary').click();
			await expect(question.locator('p')).toBeVisible();
		});
	});

	test('a script that never arrives leaves the whole page in its place', async ({ page }) => {
		await page.route('**/_astro/*.js', (route) => route.abort());
		await page.goto('/');
		await expect(page.locator('html')).not.toHaveClass(/\bmoves\b/, { timeout: 8000 });
		await complete(page);
	});
});
