// The header takes the colour of the section under it.
export function initNavGround(nav: HTMLElement) {
	const grounds = [...document.querySelectorAll<HTMLElement>('main > [data-ground], footer[data-ground]')];
	const update = () => {
		const line = nav.offsetHeight + 6;
		let under = grounds[0];
		for (const ground of grounds) {
			// One that is not shown has no box.
			const { top, bottom } = ground.getBoundingClientRect();
			if (top <= line && bottom > 0) under = ground;
		}
		if (!under) return;
		nav.dataset.ground = under.dataset.ground;
	};
	window.addEventListener('scroll', update, { passive: true });
	window.addEventListener('resize', update);
	update();
}
