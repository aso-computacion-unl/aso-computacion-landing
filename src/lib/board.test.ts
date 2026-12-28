import { describe, expect, it } from 'vitest';
import { portraitCrop } from './board';

const photo = (width: number, height: number) => ({
	src: 'https://res.cloudinary.com/x/a.jpg',
	width,
	height,
	alt: '',
});

describe('portraitCrop', () => {
	it('uses the crop tuned for that photo', () => {
		expect(portraitCrop({ name: 'Viviana Córdova', photo: photo(1200, 1600) })).toEqual({
			zoom: 1.62,
			faceX: 0.47,
			top: -15,
		});
	});

	it('takes the plain crop for a new photo or a new member, always covering the frame', () => {
		expect(portraitCrop({ name: 'Viviana Córdova', photo: photo(900, 1200) })).toEqual({
			zoom: 1.1,
			faceX: 0.5,
			top: 0,
		});
		expect(portraitCrop({ name: 'Ana Pérez', photo: photo(1600, 900) }).zoom).toBeCloseTo((4 / 3) * (16 / 9), 6);
	});
});
