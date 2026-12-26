import { describe, expect, it } from 'vitest';
import { boardPlaces, portraitCrop } from './board';

const photo = (width: number, height: number) => ({
	src: 'https://res.cloudinary.com/x/a.jpg',
	width,
	height,
	alt: '',
});

describe('boardPlaces', () => {
	it('puts the first member at the top and the rest down both diagonals', () => {
		expect(boardPlaces(7)).toEqual([
			{ column: 4, step: 0 },
			{ column: 3, step: 1 },
			{ column: 5, step: 1 },
			{ column: 6, step: 2 },
			{ column: 2, step: 2 },
			{ column: 7, step: 3 },
			{ column: 1, step: 3 },
		]);
	});

	it('gives every member a column of their own, whatever the size of the board', () => {
		for (let count = 0; count <= 9; count += 1) {
			const columns = boardPlaces(count).map(({ column }) => column);
			expect([...columns].sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
		}
	});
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
