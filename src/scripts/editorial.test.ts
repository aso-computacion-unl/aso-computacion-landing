import { describe, expect, it } from 'vitest';
import { DEAL_TILTS, dealTilt, magnetOffset, stageFits, trackHead, trackScroll, US_PIN_TOP } from './editorial';

describe('dealTilt', () => {
	it('alternates the tilt of the cards dealt in, repeating after each set', () => {
		expect(DEAL_TILTS.map((_, index) => dealTilt(index))).toEqual(DEAL_TILTS);
		expect(dealTilt(DEAL_TILTS.length)).toBe(DEAL_TILTS[0]);
		expect(dealTilt(DEAL_TILTS.length * 3 + 1)).toBe(DEAL_TILTS[1]);
	});

	it('keeps neighbours on opposite sides and the tilt small enough to read as a card, not a spin', () => {
		expect(Math.sign(dealTilt(0))).not.toBe(Math.sign(dealTilt(1)));
		for (const tilt of DEAL_TILTS) expect(Math.abs(tilt)).toBeLessThanOrEqual(4);
	});
});

describe('trackHead', () => {
	it('draws the line from 15% to 85% of the screen while the track slides its whole distance', () => {
		expect(trackHead(0, 2000, 1000)).toEqual({ scale: 0.15, x: 150 });
		const end = trackHead(1, 2000, 1000);
		expect(end.scale).toBeCloseTo(0.85);
		expect(end.x).toBeCloseTo(2850);
	});
});

describe('trackScroll', () => {
	it('scrolls the page to where the stop shows a tenth of the screen in from the left', () => {
		// A stop 1100px along a track that slides 2000px while the page scrolls from 500 to 3300.
		expect(trackScroll(1100, 2000, 1000, 500, 3300)).toBeCloseTo(500 + (1000 / 2000) * 2800);
	});

	it('never scrolls before the pin or past the end of the slide', () => {
		expect(trackScroll(0, 2000, 1000, 500, 3300)).toBe(500);
		expect(trackScroll(9000, 2000, 1000, 500, 3300)).toBe(3300);
		// A track that fits needs no slide: its stops show at the start of the pin.
		expect(trackScroll(800, 0, 1000, 500, 900)).toBe(500);
	});
});

describe('stageFits', () => {
	it('pins a stage whose copy ends inside the viewport below the pin line', () => {
		expect(stageFits(500, 900)).toBe(true);
		// Exactly to the bottom edge still shows every line.
		expect(stageFits(900 * (1 - US_PIN_TOP), 900)).toBe(true);
	});

	it('keeps the stage static when the copy runs past the bottom edge', () => {
		// A 2000-character pillar in its narrow column: far taller than the room below the pin line.
		expect(stageFits(1600, 900)).toBe(false);
		expect(stageFits(900 * (1 - US_PIN_TOP) + 1, 900)).toBe(false);
	});

	it('rechecks against the viewport it is given: copy that fits a tall window may not fit a short one', () => {
		expect(stageFits(700, 900)).toBe(true);
		expect(stageFits(700, 800)).toBe(false);
	});
});

describe('magnetOffset', () => {
	const box = { left: 100, top: 50, width: 200, height: 60 };

	it('is zero with the pointer at the centre of the button', () => {
		expect(magnetOffset(box, { x: 200, y: 80 })).toEqual({ x: 0, y: 0 });
	});

	it('pulls a fraction of the distance to the centre, less horizontally than the button is wide', () => {
		const pulled = magnetOffset(box, { x: 300, y: 110 });
		expect(pulled.x).toBeCloseTo(12);
		expect(pulled.y).toBeCloseTo(6);
	});

	it('pulls the other way on the other side of the centre', () => {
		const pulled = magnetOffset(box, { x: 100, y: 50 });
		expect(pulled.x).toBeCloseTo(-12);
		expect(pulled.y).toBeCloseTo(-6);
	});

	it('never moves a button further than a fraction of its own size', () => {
		const far = magnetOffset(box, { x: 5000, y: 5000 });
		expect(far.x).toBeLessThanOrEqual(box.width * 0.12);
		expect(far.y).toBeLessThanOrEqual(box.height * 0.2);
	});
});
