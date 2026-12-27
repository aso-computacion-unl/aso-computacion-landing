// The board's portraits: where each one stands and how it is cropped. Pure.
import { slugify } from './admin-content/map';
import type { TeamMember } from './admin-content/model';

// The portraits step down both diagonals of the mark and meet at the first member of the list. `step`: how many half
// frames lower than the first one.
export interface Place {
	column: number;
	step: number;
}

// On which side each next member stands, so the roles of a pair (vice president and their alternate) stay together.
const SIDES = [-1, 1, 1, -1, 1, -1];

export function boardPlaces(count: number): Place[] {
	const next = { '-1': 0, '1': 0 };
	const offsets = Array.from({ length: count }, (_, i) => {
		if (i === 0) return 0;
		const side = SIDES[(i - 1) % SIDES.length] as -1 | 1;
		next[side] += 1;
		return side * next[side];
	});
	const left = Math.max(0, ...offsets.map((offset) => -offset));
	return offsets.map((offset) => ({ column: offset + left + 1, step: Math.abs(offset) }));
}

// The most members the diagonal takes before a portrait gets too narrow; a larger board is a plain grid.
export const DIAGONAL_MAX = 9;

export interface Crop {
	// Zoom, centre of the face (share of the photo's width) and how far down the photo starts (% of the frame's height).
	zoom: number;
	faceX: number;
	top: number;
}

const DEFAULT_CROP: Crop = { zoom: 1.1, faceX: 0.5, top: 0 };

// Crops tuned by eye so every face has the same size and eye line. Each belongs to one photo, known by its size: a new
// photo of the same person takes the default crop until somebody tunes it.
const CROPS: Record<string, Crop & { width: number; height: number }> = {
	'emilio-jaramillo': { width: 577, height: 1024, zoom: 1.18, faceX: 0.51, top: -1 },
	'viviana-cordova': { width: 1200, height: 1600, zoom: 1.62, faceX: 0.47, top: -15 },
	'miguel-armas': { width: 722, height: 1280, zoom: 1.18, faceX: 0.5, top: 0 },
	'kiara-condoy': { width: 1200, height: 1600, zoom: 1.42, faceX: 0.38, top: 0 },
	'marco-chiliguano': { width: 720, height: 1280, zoom: 1.36, faceX: 0.55, top: -13 },
	'alejandro-padilla': { width: 1200, height: 1600, zoom: 2.75, faceX: 0.345, top: -48 },
	'melissa-contento': { width: 1086, height: 1448, zoom: 1.22, faceX: 0.49, top: -1 },
};

export function portraitCrop({ name, photo }: Pick<TeamMember, 'name' | 'photo'>): Crop {
	const size = typeof photo.src === 'string' ? (photo as { width: number; height: number }) : photo.src;
	const tuned = CROPS[slugify(name)];
	if (!tuned || tuned.width !== size.width || tuned.height !== size.height) {
		// A landscape photo has to be zoomed until it covers the 3:4 frame.
		return { ...DEFAULT_CROP, zoom: Math.max(DEFAULT_CROP.zoom, (4 / 3) * (size.width / size.height)) };
	}
	return { zoom: tuned.zoom, faceX: tuned.faceX, top: tuned.top };
}
