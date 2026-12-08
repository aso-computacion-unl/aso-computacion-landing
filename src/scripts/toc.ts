// The privacy policy's index (src/views/PrivacyPage.astro): the link of the section being read is marked current. The
// section being read is the last one whose top has passed the reading line, a quarter of the way down the window; at the
// end of the page it is the last section, which may be too short to ever reach that line.

// Share of the window height where the reading line sits.
const READING_LINE = 0.25;

// Index of the current section, from the tops of the sections in page order; -1 above the first one.
export function currentSection(tops: readonly number[], line: number, atEnd: boolean): number {
	if (atEnd) return tops.length - 1;
	let current = -1;
	tops.forEach((top, index) => {
		if (top <= line) current = index;
	});
	return current;
}

export function initToc(nav: HTMLElement): void {
	const links = [...nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
	const sections = links.map((link) => document.getElementById(link.hash.slice(1))?.closest('section') ?? null);
	let frame = 0;
	const update = () => {
		frame = 0;
		const root = document.documentElement;
		const tops = sections.map((section) => section?.getBoundingClientRect().top ?? Infinity);
		const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= root.scrollHeight - 2;
		const current = currentSection(tops, window.innerHeight * READING_LINE, atEnd);
		links.forEach((link, index) => {
			if (index === current) link.setAttribute('aria-current', 'true');
			else link.removeAttribute('aria-current');
		});
	};
	const schedule = () => {
		if (!frame) frame = requestAnimationFrame(update);
	};
	window.addEventListener('scroll', schedule, { passive: true });
	window.addEventListener('resize', schedule);
	update();
}
