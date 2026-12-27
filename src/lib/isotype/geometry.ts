// The ASO isotype as geometry: the four official outlines and the only transforms they may take. Pure, so the rules of
// the mark (upright, one uniform scale, one oblique depth, movement along its own axes) are unit-tested; the 3D scene
// (src/scripts/mark-scene.ts) draws what this returns.

// Order of the paths inside both official files (src/assets/brand/isotype-*.svg).
export const PARTS = ['left', 'right', 'cursor', 'chevron'] as const;
export type PartId = (typeof PARTS)[number];

// The official viewBox: every length here is in its units.
export const VIEW = { x: 278, y: 165, width: 186, height: 209 };
// The extrusion as it shows on screen: a third of the bracket's stroke, to the lower right along the mark's 2:1 axis.
export const DEPTH = { x: 9.2, y: 4.6 };
// How far a front stands over its ground.
export const RISE = 22;

export interface Point {
	x: number;
	y: number;
}

// Where a mark stands on screen: the corner of the official viewBox in px (y down) and px per logo unit.
export interface Placement extends Point {
	k: number;
}

const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < 0.12;

// The `d` of each path of an official file, in order.
export const pathsOf = (svg: string): string[] => [...svg.matchAll(/\sd="([^"]+)"/g)].map((match) => match[1]);

// An official path (absolute M, L, C and Z only) as the points of its outline, from the corner of the viewBox, y up.
export function outline(d: string, divisions = 14): Point[] {
	const points: Point[] = [];
	const add = (x: number, y: number) => {
		const point = { x: x - VIEW.x, y: VIEW.y - y };
		const last = points.at(-1);
		if (!last || !near(last, point)) points.push(point);
	};
	let from: Point = { x: 0, y: 0 };
	for (const [, command, rest] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
		const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
		if (command === 'C') {
			for (let i = 1; i <= divisions; i += 1) {
				const t = i / divisions;
				const s = 1 - t;
				const at = (a: number, b: number, c: number, e: number) =>
					s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * e;
				add(at(from.x, n[0], n[2], n[4]), at(from.y, n[1], n[3], n[5]));
			}
			from = { x: n[4], y: n[5] };
		} else if (command !== 'Z') {
			add(n[0], n[1]);
			from = { x: n[0], y: n[1] };
		}
	}
	if (points.length > 1 && near(points[0], points[points.length - 1])) points.pop();
	return points;
}

export const isClockwise = (points: readonly Point[]): boolean =>
	points.reduce((sum, a, i) => {
		const b = points[(i + 1) % points.length];
		return sum + a.x * b.y - b.x * a.y;
	}, 0) < 0;

// The parallel outline at `distance` (positive grows), mitred.
export function offsetOutline(points: readonly Point[], distance: number): Point[] {
	const sign = isClockwise(points) ? -1 : 1;
	const unit = (a: Point, b: Point) => {
		const length = Math.hypot(b.x - a.x, b.y - a.y);
		return { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
	};
	return points.map((point, i) => {
		const u = unit(points[(i + points.length - 1) % points.length], point);
		const v = unit(point, points[(i + 1) % points.length]);
		const scale = (sign * distance) / Math.max(0.5, 1 + u.x * v.x + u.y * v.y);
		return { x: point.x + (u.y + v.y) * scale, y: point.y - (u.x + v.x) * scale };
	});
}

// The one matrix a part may take (row-major, y up, 1 unit = 1 px): a uniform scale in the plane of the screen and an
// oblique depth. `lift` goes from 0 (flat in its slot) to 1 (the whole block). Nothing rotates.
export function blockMatrix({ x, y, k }: Placement, lift: number): number[] {
	const f = k * lift;
	const a = (f * DEPTH.x) / RISE;
	const b = (f * DEPTH.y) / RISE;
	return [k, 0, -a, x, 0, k, b, -y, 0, 0, f, RISE * f, 0, 0, 0, 1];
}

// Where a point of a part lands on screen (px, y down). `z` is 0 on the front and -RISE on the back.
export function project(matrix: readonly number[], { x, y }: Point, z = 0): Point {
	return {
		x: matrix[0] * x + matrix[1] * y + matrix[2] * z + matrix[3],
		y: -(matrix[4] * x + matrix[5] * y + matrix[6] * z + matrix[7]),
	};
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// From one place to another using only the axes of the mark: one diagonal first, then the other one or the vertical.
export function alongAxes(from: Placement, to: Placement, t: number): Placement {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const sign = Math.sign(dy) || 1;
	let first: [number, number];
	if (Math.abs(dy) > Math.abs(dx) / 2) first = [dx, (sign * Math.abs(dx)) / 2];
	else {
		const reach = Math.abs(dx) / 2 + Math.abs(dy);
		first = [Math.sign(dx) * reach, (sign * reach) / 2];
	}
	const second = [dx - first[0], dy - first[1]];
	const l1 = Math.hypot(...first);
	const l2 = Math.hypot(second[0], second[1]);
	const travelled = t * (l1 + l2);
	const p = l1 ? Math.min(1, travelled / l1) : 1;
	const q = l2 ? clamp((travelled - l1) / l2) : 0;
	return {
		x: from.x + first[0] * p + second[0] * q,
		y: from.y + first[1] * p + second[1] * q,
		k: from.k + (to.k - from.k) * t,
	};
}
