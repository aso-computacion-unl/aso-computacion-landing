// The board's portraits: how each one is cropped. Pure.
import { slugify } from './admin-content/map';
import type { TeamMember } from './admin-content/model';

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
