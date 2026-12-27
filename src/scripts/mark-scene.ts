// The four parts of the mark as solid blocks (three.js, loaded lazily by home-motion.ts). No page knowledge here.
// The mark is a 2:1 isometric drawing, so the stage is one too: an orthographic camera, fronts parallel to the screen and
// one oblique extrusion to the lower right (src/lib/isotype/geometry.ts has the only matrix a part may take). Nothing here
// rotates, and nothing must. Stage space: 1 unit = 1 CSS px, origin at the top left of the window, y up.
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	DirectionalLight,
	DoubleSide,
	ExtrudeGeometry,
	Float32BufferAttribute,
	Mesh,
	MeshBasicMaterial,
	MeshPhysicalMaterial,
	NoToneMapping,
	OrthographicCamera,
	PlaneGeometry,
	PMREMGenerator,
	Scene,
	ShadowMaterial,
	Shape,
	SphereGeometry,
	Vector2,
	VSMShadowMap,
	WebGLRenderer,
} from 'three';
import colorFile from '../assets/brand/isotype-color.svg?raw';
import whiteFile from '../assets/brand/isotype-white.svg?raw';
import {
	blockMatrix,
	offsetOutline,
	outline,
	PARTS,
	pathsOf,
	RISE,
	type PartId,
	type Placement,
	type Point,
} from '../lib/isotype/geometry';

// light: for blue and navy grounds. dark: for gold and pale ones.
export type Tone = 'light' | 'dark';

const BEVEL = 1.1;
const SLOT = 2.4;
// The official fills, and the walls of each.
const WHITE = '#ffffff';
const SKY = '#2bb2e4';
const INK = '#062e5f';
const WALL: Record<string, string> = { [WHITE]: '#9db7ee', [SKY]: '#1385bb', [INK]: '#1a57a3' };

interface Piece {
	block: BufferGeometry;
	slot: BufferGeometry;
}
interface Uniforms {
	uFront: { value: Color };
	uWall: { value: Color };
}
interface Part {
	solid: Mesh<BufferGeometry, MeshPhysicalMaterial>;
	slot: Mesh<BufferGeometry, MeshBasicMaterial>;
	uniforms: Uniforms;
	tone?: Tone;
}
export type Mark = Record<PartId, Part>;

// The groups of an extrusion share positions but not normals: smooth the rounded walls and the bevel, keep real corners.
function smoothNormals(geometry: BufferGeometry, degrees: number) {
	const position = geometry.attributes.position;
	const normal = geometry.attributes.normal;
	const limit = Math.cos((degrees * Math.PI) / 180);
	const groups = new Map<string, number[]>();
	const old: [number, number, number][] = [];
	for (let i = 0; i < position.count; i += 1) {
		const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 200)).join();
		const group = groups.get(key);
		if (group) group.push(i);
		else groups.set(key, [i]);
		old.push([normal.getX(i), normal.getY(i), normal.getZ(i)]);
	}
	for (const group of groups.values())
		for (const i of group) {
			const a = old[i];
			const sum = [0, 0, 0];
			for (const j of group) {
				const b = old[j];
				if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > limit) b.forEach((v, axis) => (sum[axis] += v));
			}
			const length = Math.hypot(...sum) || 1;
			normal.setXYZ(i, sum[0] / length, sum[1] / length, sum[2] / length);
		}
}

// One official path as a block (front at z = 0) and as the empty slot it leaves. The widest section of the block is
// exactly the drawn outline: the path plus half its stroke.
function piece(d: string, stroke: number): Piece {
	const path = outline(d);
	const edge = offsetOutline(path, stroke);
	const block = new ExtrudeGeometry(new Shape(path.map(({ x, y }) => new Vector2(x, y))), {
		depth: RISE - 2 * BEVEL,
		bevelEnabled: true,
		bevelSize: BEVEL,
		bevelThickness: BEVEL,
		bevelOffset: stroke - BEVEL,
		bevelSegments: 4,
		curveSegments: 1,
	});
	block.translate(0, 0, BEVEL - RISE);
	smoothNormals(block, 32);
	const normal = block.attributes.normal;
	const front = new Float32Array(normal.count);
	for (let i = 0; i < normal.count; i += 1) front[i] = normal.getZ(i);
	block.setAttribute('aFront', new BufferAttribute(front, 1));

	// The slot: a ribbon just inside the outline.
	const inner = offsetOutline(edge, -SLOT);
	const count = edge.length;
	const slot = new BufferGeometry();
	const flat = (points: Point[]) => points.flatMap(({ x, y }) => [x, y, 0]);
	slot.setAttribute('position', new Float32BufferAttribute([...flat(edge), ...flat(inner)], 3));
	slot.setIndex(
		edge.flatMap((_, i) => {
			const j = (i + 1) % count;
			return [i, j, count + i, j, count + j, count + i];
		}),
	);
	return { block, slot };
}

// Open daylight: a pale sky with one large soft window up and to the left.
function daylight() {
	const scene = new Scene();
	const light = (color: string, strength: number) =>
		new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: DoubleSide });
	scene.add(new Mesh(new SphereGeometry(20, 32, 16), light('#c9d8ff', 0.85)));
	const window = new Mesh(new PlaneGeometry(16, 12), light('#ffffff', 3.2));
	window.position.set(-9, 9, 9);
	window.lookAt(0, 0, 0);
	scene.add(window);
	return scene;
}

export class MarkScene {
	private readonly renderer: WebGLRenderer;
	private readonly scene = new Scene();
	private readonly camera = new OrthographicCamera(0, 1, 0, -1, 0, 4000);
	private readonly sun = new DirectionalLight('#fffdf6', 1.5);
	private readonly ground: Mesh<PlaneGeometry, ShadowMaterial>;
	// Light grounds on screen, [from, to] in device px.
	private readonly bright = { uBright: { value: [new Vector2(-1, -2), new Vector2(-1, -2)] } };
	private readonly pieces: Record<Tone, Piece[]> = { light: [], dark: [] };
	private readonly pixelRatio: number;
	private width = 1;
	private height = 1;

	constructor(canvas: HTMLCanvasElement, { pixelRatio, shadow }: { pixelRatio: number; shadow: number }) {
		this.pixelRatio = pixelRatio;
		const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
		this.renderer = renderer;
		renderer.setClearColor(0, 0);
		renderer.toneMapping = NoToneMapping;
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = VSMShadowMap;
		this.camera.position.z = 2000;

		this.sun.castShadow = true;
		this.sun.shadow.mapSize.set(shadow, shadow);
		this.sun.shadow.radius = 5;
		this.sun.shadow.blurSamples = 10;
		this.sun.shadow.bias = -0.0006;
		this.sun.shadow.normalBias = 1.2;
		this.scene.add(this.sun, this.sun.target);

		this.ground = new Mesh(
			new PlaneGeometry(1, 1),
			new ShadowMaterial({ color: '#06124a', opacity: 0.46, depthWrite: false }),
		);
		// On gold the shadow is a darker gold, not grey.
		this.ground.material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, this.bright);
			shader.fragmentShader = `uniform vec2 uBright[2];
				float within(vec2 b) { return step(b.x, gl_FragCoord.y) * step(gl_FragCoord.y, b.y); }
				${shader.fragmentShader.replace(
					'vec4( color,',
					'vec4( mix(color, vec3(.27, .12, .0), max(within(uBright[0]), within(uBright[1]))),',
				)}`;
		};
		this.ground.receiveShadow = true;
		this.ground.renderOrder = -1;
		this.scene.add(this.ground);
		this.resize();
	}

	// The heavy part, in small steps: `breathe` lets the browser attend to the visitor between them.
	async prepare(breathe: () => Promise<void>) {
		const environment = new PMREMGenerator(this.renderer);
		this.scene.environment = environment.fromScene(daylight(), 0.035).texture;
		this.scene.environmentIntensity = 0.55;
		environment.dispose();
		await breathe();
		for (const d of pathsOf(whiteFile)) {
			this.pieces.light.push(piece(d, 0.5));
			await breathe();
		}
		// In the colour file the chevron and the cursor carry no stroke.
		for (const [i, d] of pathsOf(colorFile).entries()) {
			this.pieces.dark.push(piece(d, i < 2 ? 0.5 : 0));
			await breathe();
		}
	}

	// Compiles and uploads what is on the stage now, so nothing stalls the first time it is seen.
	async warm() {
		await this.renderer.compileAsync(this.scene, this.camera);
		this.render({ x: 0, y: 0 }, []);
	}

	private material(uniforms: Uniforms) {
		const material = new MeshPhysicalMaterial({ roughness: 0.46, specularIntensity: 0.4, transparent: true });
		material.onBeforeCompile = (shader) => {
			Object.assign(shader.uniforms, uniforms);
			shader.vertexShader = `attribute float aFront; varying float vFront;
				${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFront = aFront;')}`;
			shader.fragmentShader = `uniform vec3 uFront, uWall; varying float vFront;
				${shader.fragmentShader
					.replace(
						'#include <color_fragment>',
						'float front = smoothstep(.35, .97, vFront); diffuseColor.rgb = mix(uWall, uFront, front);',
					)
					// The front keeps the official colour: light shapes it, it does not repaint it.
					.replace(
						'#include <opaque_fragment>',
						'outgoingLight = mix(outgoingLight, uFront, front * .62);\n#include <opaque_fragment>',
					)}`;
		};
		material.customProgramCacheKey = () => 'mark-part';
		return material;
	}

	// One whole mark.
	mark(tone: Tone): Mark {
		const part = (): Part => {
			const uniforms = { uFront: { value: new Color(WHITE) }, uWall: { value: new Color(WALL[WHITE]) } };
			const solid = new Mesh(new BufferGeometry(), this.material(uniforms));
			const slot = new Mesh(
				new BufferGeometry(),
				new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide }),
			);
			solid.castShadow = true;
			solid.receiveShadow = true;
			for (const mesh of [solid, slot]) {
				mesh.matrixAutoUpdate = false;
				mesh.frustumCulled = false;
				mesh.visible = false;
				this.scene.add(mesh);
			}
			return { solid, slot, uniforms };
		};
		const mark: Mark = { left: part(), right: part(), cursor: part(), chevron: part() };
		this.dress(mark, tone);
		return mark;
	}

	// The same blocks can change tone while they are off the screen.
	dress(mark: Mark, tone: Tone) {
		if (mark.left.tone === tone) return;
		PARTS.forEach((id, i) => {
			const part = mark[id];
			const front = id === 'right' ? SKY : tone === 'light' ? WHITE : INK;
			part.solid.geometry = this.pieces[tone][i].block;
			part.slot.geometry = this.pieces[tone][i].slot;
			part.uniforms.uFront.value.set(front);
			part.uniforms.uWall.value.set(WALL[front]);
			part.slot.material.color.set(front);
			part.tone = tone;
		});
	}

	// lift: 0 flat in its slot, 1 the whole block. slot: opacity of the empty slot.
	put({ solid, slot }: Part, place: Placement, lift: number, slotOpacity = 0) {
		solid.visible = lift > 0.004;
		slot.visible = slotOpacity > 0.01;
		if (solid.visible) {
			solid.matrix.fromArray(blockMatrix(place, lift)).transpose();
			solid.material.opacity = Math.min(1, lift * 5);
		}
		if (slot.visible) {
			const { x, y, k } = place;
			slot.matrix.set(k, 0, 0, x, 0, k, 0, -y, 0, 0, 1, 0.5, 0, 0, 0, 1);
			slot.material.opacity = slotOpacity;
		}
	}

	hide(mark: Mark) {
		for (const id of PARTS) mark[id].solid.visible = mark[id].slot.visible = false;
	}

	resize() {
		const canvas = this.renderer.domElement;
		const w = document.documentElement.clientWidth;
		const h = canvas.clientHeight || window.innerHeight;
		this.width = w;
		this.height = h;
		this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelRatio));
		this.renderer.setSize(w, h, false);
		this.camera.right = w;
		this.camera.bottom = -h;
		this.camera.updateProjectionMatrix();
		this.ground.scale.set(w, h, 1);
		this.ground.position.set(w / 2, -h / 2, 0);
		this.sun.target.position.set(w / 2, -h / 2, 0);
		const reach = Math.max(w, h) / 2 + 200;
		Object.assign(this.sun.shadow.camera, {
			left: -reach,
			right: reach,
			top: reach,
			bottom: -reach,
			near: 100,
			far: 4200,
		});
		this.sun.shadow.camera.updateProjectionMatrix();
	}

	// pointer: -1 to 1, it barely moves the light. bright: up to two [top, bottom] screen bands with a light ground.
	render(pointer: Point, bright: [number, number][]) {
		const px = this.renderer.getPixelRatio();
		this.sun.position.set(this.width / 2 - 1500 + pointer.x * 130, -this.height / 2 + 750 - pointer.y * 90, 1500);
		bright.forEach(([top, bottom], i) =>
			this.bright.uBright.value[i].set((this.height - bottom) * px, (this.height - top) * px),
		);
		this.renderer.render(this.scene, this.camera);
	}
}
