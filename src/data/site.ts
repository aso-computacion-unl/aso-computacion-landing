// Landing-owned content: copy, structural timeline entries and the demo placeholders. Real, editable content (events,
// FAQ, pillars, socials, board, site copy) comes from the admin and is resolved in ./content.ts, with
// ./fallback.json as the committed snapshot used when the admin is unreachable. Edit that, not this, for real content.

import type { Locale } from '../i18n/locales';
import { activityTypes } from '../lib/admin-content/model';
import type { FaqItem, Pillar, SiteCopy, TimelineEntry } from '../lib/admin-content/model';

import feriaProyectos from '../assets/demo/feria-proyectos.jpg';
import hackaton from '../assets/demo/hackaton.jpg';
import charlaCiberseguridad from '../assets/demo/charla-ciberseguridad.jpg';
import tallerGit from '../assets/demo/taller-git.jpg';
import tallerPython from '../assets/demo/taller-python.jpg';
import torneoProgramacion from '../assets/demo/torneo-programacion.jpg';

export { activityTypes };
export type { ActivityType, TimelineKind } from '../lib/admin-content/model';

// Default copy. The admin's site settings override tagline, description and about when they exist.
export const site: SiteCopy = {
	name: 'ASO Computación',
	tagline: 'Asociación Estudiantil de la carrera de Computación',
	// The hero headline, one entry per line.
	headline: ['Computación', 'se arma', 'contigo.'],
	description:
		'Somos la asociación de estudiantes de Computación de la UNL: talleres, charlas y eventos, y tu voz ante la facultad.',
	about: 'Representamos a quienes estudian Computación en la Universidad Nacional de Loja.',
};

// The address people can write to. Shown in the footer and published as the organization's contact in the structured
// data: change it here only.
export const contactEmail = 'aso.computacion@gmail.com';

// DEMO: the three pillars of Nosotros (invented copy). Shown only while the fallback snapshot has
// no pillars. Replace with the board's own words in the admin.
export const demoPillars: Pillar[] = [
	{
		id: 'representamos',
		word: 'VOZ',
		title: 'Representamos',
		text: 'Llevamos lo que piensan los estudiantes de Computación hasta quienes toman las decisiones en la carrera.',
		image: {
			src: charlaCiberseguridad,
			alt: 'Foto de ejemplo: público sentado durante una charla en un auditorio oscuro',
		},
		demo: true,
	},
	{
		id: 'organizamos',
		word: 'EVENTOS',
		title: 'Organizamos',
		text: 'Talleres, charlas y encuentros para aprender fuera del aula y pasarla bien con tu carrera.',
		image: { src: hackaton, alt: 'Foto de ejemplo: una sala amplia con personas programando en sus puestos' },
		demo: true,
	},
	{
		id: 'acompanamos',
		word: 'APOYO',
		title: 'Acompañamos',
		text: 'Desde primer ciclo: que te sientas escuchado y apoyado desde el primer día.',
		demo: true,
	},
];

// The links of the header. The home also has Actividades, FAQ and the socials, which the footer lists.
export const navLinks = [
	{ label: 'Inscripciones', href: '#inscripciones' },
	{ label: 'Foro', href: '#foro' },
	{ label: 'Novedades', href: '/novedades' },
	{ label: 'Directiva', href: '#directiva' },
];

export const footerLinks = [
	{ label: 'Inscripciones', href: '#inscripciones' },
	{ label: 'Foro', href: '#foro' },
	{ label: 'Actividades', href: '#actividades' },
	{ label: 'Novedades', href: '/novedades' },
	{ label: 'Preguntas', href: '#faq' },
];

// DEMO: placeholder events (invented titles, dates and photos), shown only on the fallback path so the prototype looks
// complete. Their kind (upcoming or past) is derived from `date` at build time, like any other event.
export const demoEvents: Omit<TimelineEntry, 'kind'>[] = [
	{
		id: 'feria-de-proyectos',
		date: '2026-12-11',
		type: 'evento',
		demo: true,
		stamp: '11 dic 2026',
		title: 'Feria de proyectos y cierre de ciclo',
		description: 'Un espacio para mostrar lo que construimos durante el ciclo y despedirlo juntos.',
		meta: { hora: '10:00', lugar: 'Auditorio de la facultad', para: 'todos los ciclos' },
		image: { src: feriaProyectos, alt: 'Foto de ejemplo: tres estudiantes sonríen frente a sus laptops' },
	},
	{
		id: 'hackaton',
		date: '2026-11-28',
		type: 'evento',
		demo: true,
		stamp: '28 nov 2026',
		title: 'Hackatón ASO Computación',
		description: 'Equipos, una idea y un día para construirla. Ven con tu laptop.',
		meta: { hora: '09:00', lugar: 'Laboratorios de la carrera', para: 'todos los ciclos' },
		image: { src: hackaton, alt: 'Foto de ejemplo: una sala amplia con personas programando en sus puestos' },
	},
	{
		id: 'taller-python',
		date: '2026-11-12',
		type: 'taller',
		demo: true,
		stamp: '12 nov 2026',
		title: 'Taller de Python para primer ciclo',
		description: 'Tu primer programa, paso a paso y sin experiencia previa.',
		meta: { hora: '15:00', lugar: 'Laboratorio de cómputo', para: 'primer ciclo' },
		featured: true,
		image: { src: tallerPython, alt: 'Foto de ejemplo: dos personas revisan código en una laptop' },
	},
	{
		id: 'charla-ciberseguridad',
		date: '2026-09-18',
		type: 'charla',
		demo: true,
		stamp: '18 sep 2026',
		title: 'Charla: introducción a la ciberseguridad',
		description: 'Cómo se protege la información hoy y por dónde puedes empezar a aprender.',
		meta: { hora: '16:00', lugar: 'Auditorio de la facultad', para: 'todos los ciclos' },
		featured: true,
		image: {
			src: charlaCiberseguridad,
			alt: 'Foto de ejemplo: público sentado durante una charla en un auditorio oscuro',
		},
	},
	{
		id: 'torneo-programacion',
		date: '2026-06-25',
		type: 'evento',
		demo: true,
		stamp: '25 jun 2026',
		title: 'Torneo de programación',
		description: 'Resolver problemas contra el reloj, en equipo, para cerrar el semestre.',
		meta: { hora: '14:00', lugar: 'Laboratorios de la carrera', para: 'todos los ciclos' },
		featured: true,
		image: {
			src: torneoProgramacion,
			alt: 'Foto de ejemplo: laptops, cuadernos y manos trabajando sobre una mesa vista desde arriba',
		},
	},
	{
		id: 'taller-git',
		date: '2026-05-20',
		type: 'taller',
		demo: true,
		stamp: '20 may 2026',
		title: 'Taller de Git y GitHub',
		description: 'Control de versiones desde cero: cómo guardar, compartir y trabajar en equipo.',
		meta: { hora: '15:00', lugar: 'Laboratorio de cómputo', para: 'todos los ciclos' },
		image: { src: tallerGit, alt: 'Foto de ejemplo: estudiantes ríen mientras trabajan con laptops en una biblioteca' },
	},
];

// The forum section: one question as the forum shows it, with its best answer first. Illustrative, tagged "Ejemplo" and
// without names. The forum itself lives on the admin's origin (`/foro`, see ../lib/admin-content/forum.ts).
export interface ForumCopy {
	title: string;
	example: { ask: string; best: string; other: string };
}

export const forum: ForumCopy = {
	title: 'No te quedes con la duda.',
	example: {
		ask: '¿Cómo practican recursividad?',
		best: 'Dibuja el árbol en papel antes de escribir.',
		other: 'Empieza con factorial y Fibonacci.',
	},
};

// DEMO: frequently asked questions (invented answers; the Instagram DM channel is real).
export const demoFaqItems: FaqItem[] = [
	{
		topic: 'participar',
		q: '¿Quién puede participar?',
		a: 'Las actividades están abiertas a cualquier estudiante de Computación, de primer ciclo a último, sin experiencia previa. La directiva, en cambio, es elegida: aquí lo que sí puedes hacer es aportar ideas.',
	},
	{
		topic: 'costo',
		q: '¿Tiene algún costo?',
		a: 'Participar en las actividades de la ASO es gratis. Si alguna actividad necesitara un aporte, se avisa de antemano en Instagram.',
	},
	{
		topic: 'avisos',
		q: '¿Cómo me entero de las actividades?',
		a: 'Todo se anuncia primero en nuestro Instagram. También publicamos en TikTok y LinkedIn.',
	},
	{
		topic: 'proponer',
		q: '¿Puedo proponer un taller o una charla?',
		a: 'Claro, nos encantan. Envíanos tu idea por mensaje directo y la revisamos con la directiva.',
	},
	{
		topic: 'aso',
		q: '¿Qué hace la ASO por mí?',
		a: 'Representamos a los estudiantes, organizamos actividades para aprender fuera del aula y acompañamos a quienes llegan a primer ciclo. Tus ideas nos ayudan a hacerlo mejor.',
	},
	{
		topic: 'contacto',
		q: '¿Cómo contacto a la directiva?',
		a: 'Por mensaje directo en nuestras redes, sobre todo Instagram. No tenemos correo público.',
	},
];

// English versions of the landing's own copy. Content from the admin (and the demo placeholders standing in for it)
// stays in Spanish: only the landing's fixed words are translated.
export interface LandingCopy {
	site: SiteCopy;
	navLinks: typeof navLinks;
	footerLinks: typeof footerLinks;
	forum: ForumCopy;
}

const enCopy: LandingCopy = {
	site: {
		name: 'ASO Computación',
		tagline: 'Student association of the Computer Science program',
		headline: ['Computing', 'is built', 'with you.'],
		description:
			'We are the Computer Science student association at the UNL: workshops, talks and events, and your voice before the faculty.',
		about: 'We represent the students of Computer Science at the Universidad Nacional de Loja.',
	},
	navLinks: [
		{ label: 'Sign-ups', href: '#inscripciones' },
		{ label: 'Forum', href: '#foro' },
		{ label: 'News', href: '/novedades' },
		{ label: 'Board', href: '#directiva' },
	],
	footerLinks: [
		{ label: 'Sign-ups', href: '#inscripciones' },
		{ label: 'Forum', href: '#foro' },
		{ label: 'Activities', href: '#actividades' },
		{ label: 'News', href: '/novedades' },
		{ label: 'Questions', href: '#faq' },
	],
	forum: {
		title: 'Do not stay stuck.',
		example: {
			ask: 'How do you practice recursion?',
			best: 'Draw the tree on paper before you write.',
			other: 'Start with factorial and Fibonacci.',
		},
	},
};

export const copy: Record<Locale, LandingCopy> = {
	es: { site, navLinks, footerLinks, forum },
	en: enCopy,
};
