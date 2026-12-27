import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShaderLib, type Box3, type Matrix4, type Mesh, type MeshPhysicalMaterial, type ShadowMaterial } from 'three';
import { DEPTH, PARTS, VIEW } from '../lib/isotype/geometry';
import { MarkScene } from './mark-scene';

// Everything but the graphics card: the renderer is a stand-in that keeps what it was asked to draw.
const drawn = vi.hoisted(() => ({ scenes: [] as import('three').Scene[], ratio: 0, size: [0, 0], compiled: 0 }));
vi.mock('three', async (original) => ({
	...(await original<typeof import('three')>()),
	WebGLRenderer: class {
		domElement = { clientHeight: 800 };
		shadowMap = {};
		setClearColor() {}
		setPixelRatio(ratio: number) {
			drawn.ratio = ratio;
		}
		getPixelRatio() {
			return drawn.ratio;
		}
		setSize(w: number, h: number) {
			drawn.size = [w, h];
		}
		async compileAsync() {
			drawn.compiled += 1;
		}
		render(scene: import('three').Scene) {
			drawn.scenes.push(scene);
		}
	},
	PMREMGenerator: class {
		fromScene() {
			return { texture: null };
		}
		dispose() {}
	},
}));

async function build() {
	const scene = new MarkScene({} as HTMLCanvasElement, { pixelRatio: 2, shadow: 1024 });
	const breathe = vi.fn(async () => {});
	await scene.prepare(breathe);
	return { scene, breathe };
}
// The front of a block on screen, in px with y down.
function front(mesh: Mesh) {
	mesh.geometry.computeBoundingBox();
	const { min, max } = mesh.geometry.boundingBox as Box3;
	const at = (matrix: Matrix4, x: number, y: number) => {
		const e = matrix.elements;
		return { x: e[0] * x + e[4] * y + e[12], y: -(e[1] * x + e[5] * y + e[13]) };
	};
	return { from: at(mesh.matrix, min.x, min.y), to: at(mesh.matrix, max.x, max.y) };
}

describe('MarkScene', () => {
	beforeEach(() => {
		drawn.scenes = [];
		vi.stubGlobal('window', { devicePixelRatio: 3, innerHeight: 800 });
		vi.stubGlobal('document', { documentElement: { clientWidth: 1200 } });
	});

	it('draws at the size of the window, with no more pixels than asked', async () => {
		await build();
		expect(drawn.size).toEqual([1200, 800]);
		expect(drawn.ratio).toBe(2);
	});

	it('gives the browser a break after every part it builds', async () => {
		const { breathe } = await build();
		expect(breathe).toHaveBeenCalledTimes(1 + 2 * PARTS.length);
	});

	it('puts every part upright, at one scale and with one depth, whatever its lift', async () => {
		const { scene } = await build();
		const mark = scene.mark('light');
		for (const lift of [0.3, 1]) {
			for (const id of PARTS) {
				scene.put(mark[id], { x: 100, y: 50, k: 2 }, lift, 1);
				const e = mark[id].solid.matrix.elements;
				// Columns x and y: the same scale and no turn nor shear. Column z, which
				// grows to the front with y up: going back is to the lower right, 2:1.
				expect([e[0], e[1], e[4], Math.abs(e[5])]).toEqual([2, 0, 0, 2]);
				expect(e[8]).toBeLessThan(0);
				expect(e[8] / e[9]).toBeCloseTo(-DEPTH.x / DEPTH.y, 5);
				expect(mark[id].solid.visible && mark[id].slot.visible).toBe(true);
			}
		}
	});

	it('keeps the four fronts inside the official drawing', async () => {
		const { scene } = await build();
		const mark = scene.mark('dark');
		for (const id of PARTS) {
			scene.put(mark[id], { x: 0, y: 0, k: 1 }, 1);
			const { from, to } = front(mark[id].solid);
			for (const [low, high, size] of [
				[Math.min(from.x, to.x), Math.max(from.x, to.x), VIEW.width],
				[Math.min(from.y, to.y), Math.max(from.y, to.y), VIEW.height],
			]) {
				expect(low).toBeGreaterThan(-RISE_ROOM);
				expect(high).toBeLessThan(size + RISE_ROOM);
			}
		}
	});

	it('dresses the brackets in the official colours of each tone', async () => {
		const { scene } = await build();
		const mark = scene.mark('light');
		const colors = () => PARTS.map((id) => `#${mark[id].uniforms.uFront.value.getHexString()}`);
		expect(colors()).toEqual(['#ffffff', '#2bb2e4', '#ffffff', '#ffffff']);
		const before = mark.left.solid.geometry;
		scene.dress(mark, 'light');
		expect(mark.left.solid.geometry).toBe(before);
		scene.dress(mark, 'dark');
		expect(colors()).toEqual(['#062e5f', '#2bb2e4', '#062e5f', '#062e5f']);
		expect(mark.left.solid.geometry).not.toBe(before);
	});

	it('hides what has no lift, and a whole mark at once', async () => {
		const { scene } = await build();
		const mark = scene.mark('light');
		scene.put(mark.cursor, { x: 0, y: 0, k: 1 }, 0, 0.5);
		expect([mark.cursor.solid.visible, mark.cursor.slot.visible]).toEqual([false, true]);
		scene.put(mark.left, { x: 0, y: 0, k: 1 }, 1);
		scene.hide(mark);
		expect(PARTS.some((id) => mark[id].solid.visible || mark[id].slot.visible)).toBe(false);
	});

	it('compiles before the first drawing', async () => {
		const { scene } = await build();
		const compiled = drawn.compiled;
		await scene.warm();
		expect(drawn.compiled).toBe(compiled + 1);
		expect(drawn.scenes).toHaveLength(1);
	});

	// The colours depend on lines of three.js that a new version could rename without an error.
	it('finds in three.js the lines it changes to keep the official colours', async () => {
		const { scene } = await build();
		const mark = scene.mark('light');
		const compile = (material: MeshPhysicalMaterial | ShadowMaterial, name: 'physical' | 'shadow') => {
			const { vertexShader, fragmentShader } = ShaderLib[name];
			const shader = { uniforms: {}, vertexShader, fragmentShader };
			material.onBeforeCompile(shader as never, null as never);
			return shader;
		};
		const part = compile(mark.left.solid.material, 'physical');
		expect(part.vertexShader).toContain('vFront = aFront;');
		expect(part.fragmentShader).toContain('mix(uWall, uFront, front)');
		expect(part.fragmentShader).toContain('mix(outgoingLight, uFront, front * .62)');
		expect(part.uniforms).toHaveProperty('uFront');

		scene.render({ x: 0, y: 0 }, [[100, 300]]);
		const ground = drawn.scenes[0].children.find((child) => (child as Mesh).renderOrder === -1) as Mesh;
		const shadow = compile(ground.material as ShadowMaterial, 'shadow');
		expect(shadow.fragmentShader).toContain('vec4( mix(color,');
		// The light band of the page, from the bottom of the window and in device px.
		const [band] = (shadow.uniforms as { uBright: { value: { x: number; y: number }[] } }).uBright.value;
		expect([band.x, band.y]).toEqual([1000, 1400]);
	});
});

// The rounded edge of a block and half a stroke.
const RISE_ROOM = 2;
