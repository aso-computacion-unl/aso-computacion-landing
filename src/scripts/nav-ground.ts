// The header takes the colour of the section under it. Over the pinned story it has no ground of its own.
export function initNavGround(nav: HTMLElement) {
	const grounds = [...document.querySelectorAll<HTMLElement>('main > [data-ground], footer[data-ground]')];
	const story = document.querySelector<HTMLElement>('.story');
	const update = () => {
		const line = nav.offsetHeight + 6;
		let under = grounds[0];
		for (const ground of grounds) if (ground.getBoundingClientRect().top <= line) under = ground;
		if (!under) return;
		nav.dataset.ground = under.dataset.ground;
		const pinned = document.documentElement.classList.contains('moves');
		const over = under === story && pinned && story.getBoundingClientRect().bottom > window.innerHeight + line;
		nav.classList.toggle('is-clear', over);
	};
	window.addEventListener('scroll', update, { passive: true });
	window.addEventListener('resize', update);
	update();
}
