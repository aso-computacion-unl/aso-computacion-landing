// The mark as a flat drawing: the same block the 3D scene shows (official front, one extrusion, one shadow), as SVG path
// data computed from the official outlines. It is what the page shows before the scene, without it and without JavaScript.
import { DEPTH, isClockwise, outline, VIEW, type Point } from './geometry';

// The shadow falls along the same axis as the extrusion, a little further.
export const SHADOW = { x: 20, y: 10 };

export interface Walls {
	// Walls that face right, and the darker ones that face down.
	right: string;
	under: string;
}

const at = (point: Point) => `${(point.x + VIEW.x).toFixed(2)} ${(VIEW.y - point.y).toFixed(2)}`;
const back = (point: Point): Point => ({ x: point.x + DEPTH.x, y: point.y - DEPTH.y });

// The walls of the extrusion that can be seen: one quad per edge whose outside looks toward the lower right.
export function walls(d: string): Walls {
	const points = outline(d);
	const sign = isClockwise(points) ? -1 : 1;
	const found: Walls = { right: '', under: '' };
	points.forEach((from, i) => {
		const to = points[(i + 1) % points.length];
		const out = { x: sign * (to.y - from.y), y: -sign * (to.x - from.x) };
		if (out.x * DEPTH.x - out.y * DEPTH.y <= 1e-6) return;
		const quad = `M${at(from)}L${at(to)}L${at(back(to))}L${at(back(from))}Z`;
		if (out.x > -out.y) found.right += quad;
		else found.under += quad;
	});
	return found;
}
