// The floating bar with the nearest activity (src/components/NextBar.astro). It shows once the hero has scrolled away
// (its mini ticket says the same), and hides while the ticket it points to or the footer is on screen, and while the
// element that has focus sits where the bar would cover it. Works with or without motion: the slide is CSS, and reduced
// motion drops it.

export interface BarView {
	// Window height.
	viewport: number;
	// Top of the band the bar takes at the bottom of the window.
	barTop: number;
	heroBottom: number;
	// The ticket the bar points to; missing when it is not on the page.
	ticket?: { top: number; bottom: number };
	footerTop: number;
	// The focused element; missing when nothing (or the bar itself) has focus.
	focus?: { top: number; bottom: number };
}

// The hero counts as gone once its bottom edge is above this share of the window.
const HERO_GONE = 0.3;

const onScreen = (box: { top: number; bottom: number }, viewport: number) => box.top < viewport && box.bottom > 0;

export function barShows({ viewport, barTop, heroBottom, ticket, footerTop, focus }: BarView): boolean {
	if (heroBottom >= viewport * HERO_GONE) return false;
	if (ticket && onScreen(ticket, viewport)) return false;
	if (footerTop < viewport) return false;
	if (focus && focus.bottom > barTop && focus.top < viewport) return false;
	return true;
}

// The bar's top edge where it shows: the window's bottom, less the bar's offset from it and its height.
const barTopOf = (bar: HTMLElement) => window.innerHeight - bar.offsetHeight - parseFloat(getComputedStyle(bar).bottom);

export function initNextBar(bar: HTMLAnchorElement) {
	const hero = document.querySelector('[data-hero]');
	const ticket = document.getElementById(decodeURIComponent(bar.hash.slice(1)));
	const footer = document.querySelector('body > footer');
	const update = () => {
		const focused = document.activeElement;
		const focus = focused && focused !== bar && focused !== document.body ? focused.getBoundingClientRect() : undefined;
		const on = barShows({
			viewport: window.innerHeight,
			barTop: barTopOf(bar),
			heroBottom: hero?.getBoundingClientRect().bottom ?? 0,
			ticket: ticket?.getBoundingClientRect(),
			footerTop: footer?.getBoundingClientRect().top ?? Infinity,
			focus,
		});
		bar.classList.toggle('is-on', on);
	};
	window.addEventListener('scroll', update, { passive: true });
	window.addEventListener('resize', update);
	document.addEventListener('focusin', update);
	document.addEventListener('focusout', () => requestAnimationFrame(update));
	update();
}
