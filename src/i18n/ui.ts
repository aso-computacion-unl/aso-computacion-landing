// The landing's fixed UI words in both languages. Content from the admin is not here: it stays as it was written.
// `en` must have every key of `es` (the type checks it, ui.test.ts checks the placeholders). To add a word: add the key
// to `es`, then to `en`, and read it with `useTranslations(locale)`. {placeholders} are filled by `t(key, { name })`.
import type { Locale } from './locales';

const es = {
	skip: 'Saltar al contenido',
	'nav.label': 'Principal',
	'nav.home': '{name}, inicio',
	'lang.switchText': 'EN',
	'lang.switchLabel': 'English version',
	newTab: '(se abre en otra pestaña)',
	example: 'Ejemplo',
	'preview.banner': 'Vista previa — no publicar',
	'preview.detail': 'Muestra borradores y contenido programado.',

	'hero.label': 'Inicio',
	'hero.intro': 'La asociación de estudiantes de Computación de la UNL.',
	'hero.cta.signup': 'Inscribirme',
	'hero.cta.upcoming': 'Ver lo que viene',
	'hero.cta.forum': 'Entrar al foro',
	'hero.cta.activities': 'Ver lo que hicimos',
	'hero.photo.alt': 'Estudiantes de Computación reunidos en el auditorio, frente a una pared de madera',
	'hero.photo.caption': 'Bienvenida a primer ciclo, en el auditorio.',

	'signups.title': '¿A cuál vienes?',
	'signups.lead': 'Talleres, charlas y torneos de la carrera.',
	'signups.go': 'Ir a inscripciones',
	'signups.list': 'Próximas actividades',
	'signups.later': 'Después:',
	'signups.none.title': 'Ahora no hay inscripciones abiertas.',
	'signups.none.lead': 'La próxima actividad puede salir de una idea tuya.',
	'signups.none.prompt': '¿Y si hacemos',
	'signups.none.action': 'Proponer una en el foro',
	'signups.none.note': 'Cuando haya fecha, la verás aquí.',
	'poster.enroll': 'Inscribirme',
	'poster.takes.unl': 'Entras con tu cuenta @unl.edu.ec.',
	'poster.takes.open': 'Sin cuenta: solo cuatro datos.',
	'poster.for': 'Para {who}.',
	'poster.free': 'Entrada libre',
	'poster.full': 'Se llenó',
	'poster.closed': 'Inscripciones cerradas',
	'poster.closesIn': 'Cierra en {days} días.',
	'poster.closesInOne': 'Cierra en 1 día.',
	'poster.closesSoon': 'Cierra en menos de un día.',
	'poster.calendar': 'Guardar en mi calendario',
	'poster.calendarTitle': 'Descarga un archivo .ics que abre tu app de calendario',
	'seats.capacity.one': '{n} cupo',
	'seats.capacity.many': '{n} cupos',
	'seats.left.one': 'Queda {n} cupo',
	'seats.left.many': 'Quedan {n} cupos',
	'seats.last.one': 'Último cupo',
	'seats.last.many': 'Últimos {n} cupos',
	'seats.in.one': 'ya se inscribió',
	'seats.in.many': 'ya se inscribieron',

	'forum.go': 'Ir al foro',
	'forum.ask': 'Pregunta lo tuyo',
	'forum.reply': 'Responder',
	'forum.answer': 'Respuesta',
	'forum.account': 'Solo entran cuentas de la UNL.',

	'activities.title': 'Lo que ya hicimos.',
	'activities.noDate': 'Fecha por confirmar',
	'activities.more.one': 'Ver la anterior',
	'activities.more.many': 'Ver las {n} anteriores',
	'activities.less.one': 'Ocultar la anterior',
	'activities.less.many': 'Ocultar las anteriores',

	'news.title': 'Novedades',
	'news.latest': 'Última publicación',
	'news.go': 'Ver todas',
	'news.seeAll': 'Ver todas las novedades',
	'news.pageDescription':
		'Avisos, resultados y noticias de {name}, la asociación de estudiantes de Computación de la UNL.',
	'news.pageLead': 'Todo lo que hemos anunciado, de lo más nuevo a lo más antiguo.',
	'news.empty': 'Todavía no publicamos novedades. Mientras tanto, todo se anuncia en nuestras redes.',
	'news.seeSocials': 'Ver redes',
	'news.backHome': 'Volver al inicio',
	'news.postTitle': '{title} · Novedades · {name}',
	'news.backAll': 'Todas las novedades',
	'news.related': 'Sigue leyendo',
	'share.title': 'Compartir',
	'share.native': 'Compartir…',
	'share.copy': 'Copiar enlace',
	'share.copied': 'Enlace copiado',
	'share.copyFailed': 'No se pudo copiar el enlace',

	'about.title': 'Tu voz ante la facultad.',
	'about.text':
		'Somos la asociación de estudiantes de Computación de la Universidad Nacional de Loja. Organizamos talleres, charlas y eventos.',

	'board.title': 'La directiva.',

	'faq.title': 'Antes de preguntar',
	'faq.forumBefore': '¿No está tu pregunta?',
	'faq.forumLink': 'Pregúntala en el foro',

	'socials.title': 'Escríbenos.',
	'socials.list': 'Redes',

	'sponsors.title': 'Nos apoyan.',
	'sponsors.list': 'Aliados y auspiciantes',

	'notFound.title': 'No encontramos esa página',
	'notFound.lead': 'El enlace puede estar roto o la página ya no existe. Vuelve al inicio y sigue desde ahí.',
	'notFound.home': 'Volver al inicio',

	'privacy.index': 'Índice',

	'footer.association': 'Asociación Estudiantil de la carrera de Computación',
	'footer.university': 'Universidad Nacional de Loja',
	'footer.nav': 'Pie',
	'footer.madeBy': 'Sitio hecho por {name}, estudiante de Computación en la UNL.',
	'footer.contact': 'Contacto del autor',
	'footer.portfolio': 'Portafolio',
	'footer.privacy': 'Privacidad',
} as const;

const en: Record<keyof typeof es, string> = {
	skip: 'Skip to content',
	'nav.label': 'Main',
	'nav.home': '{name}, home',
	'lang.switchText': 'ES',
	'lang.switchLabel': 'Versión en español',
	newTab: '(opens in a new tab)',
	example: 'Example',
	'preview.banner': 'Preview — do not publish',
	'preview.detail': 'Shows drafts and scheduled content.',

	'hero.label': 'Home',
	'hero.intro': 'The Computer Science student association at UNL.',
	'hero.cta.signup': 'Sign me up',
	'hero.cta.upcoming': 'See what is coming',
	'hero.cta.forum': 'Go to the forum',
	'hero.cta.activities': 'See what we have done',
	'hero.photo.alt': 'Computer Science students gathered in the auditorium, in front of a wooden wall',
	'hero.photo.caption': 'Welcoming the first-year students, in the auditorium.',

	'signups.title': 'Which one are you coming to?',
	'signups.lead': 'Workshops, talks and contests from the program.',
	'signups.go': 'Go to sign-ups',
	'signups.list': 'Upcoming activities',
	'signups.later': 'After that:',
	'signups.none.title': 'No sign-ups are open right now.',
	'signups.none.lead': 'The next activity could start with an idea of yours.',
	'signups.none.prompt': 'What if we',
	'signups.none.action': 'Suggest one in the forum',
	'signups.none.note': 'As soon as there is a date, you will see it here.',
	'poster.enroll': 'Sign me up',
	'poster.takes.unl': 'You sign in with your @unl.edu.ec account.',
	'poster.takes.open': 'No account: just four details.',
	'poster.for': 'For {who}.',
	'poster.free': 'Free entry',
	'poster.full': 'It filled up',
	'poster.closed': 'Sign-ups closed',
	'poster.closesIn': 'Closes in {days} days.',
	'poster.closesInOne': 'Closes in 1 day.',
	'poster.closesSoon': 'Closes in less than a day.',
	'poster.calendar': 'Save to my calendar',
	'poster.calendarTitle': 'Downloads an .ics file that opens in your calendar app',
	'seats.capacity.one': '{n} spot',
	'seats.capacity.many': '{n} spots',
	'seats.left.one': '{n} spot left',
	'seats.left.many': '{n} spots left',
	'seats.last.one': 'Last spot',
	'seats.last.many': 'Last {n} spots',
	'seats.in.one': 'has signed up',
	'seats.in.many': 'have signed up',

	'forum.go': 'Go to the forum',
	'forum.ask': 'Ask your own',
	'forum.reply': 'Reply',
	'forum.answer': 'Answer',
	'forum.account': 'UNL accounts only.',

	'activities.title': 'What we have done.',
	'activities.noDate': 'Date to be confirmed',
	'activities.more.one': 'See the earlier one',
	'activities.more.many': 'See the {n} earlier ones',
	'activities.less.one': 'Hide the earlier one',
	'activities.less.many': 'Hide the earlier ones',

	'news.title': 'News',
	'news.latest': 'Latest post',
	'news.go': 'See all',
	'news.seeAll': 'See all news',
	'news.pageDescription': 'Notices, results and news from {name}, the Computer Science student association at the UNL.',
	'news.pageLead': 'Everything we have announced, newest first.',
	'news.empty': 'We have not published any news yet. Meanwhile, everything is announced on our socials.',
	'news.seeSocials': 'See socials',
	'news.backHome': 'Back to home',
	'news.postTitle': '{title} · News · {name}',
	'news.backAll': 'All news',
	'news.related': 'Keep reading',
	'share.title': 'Share',
	'share.native': 'Share…',
	'share.copy': 'Copy link',
	'share.copied': 'Link copied',
	'share.copyFailed': 'Could not copy the link',

	'about.title': 'Your voice in the faculty.',
	'about.text':
		'We are the Computer Science student association at the Universidad Nacional de Loja. We run workshops, talks and events.',

	'board.title': 'The board.',

	'faq.title': 'Before you ask',
	'faq.forumBefore': 'Not seeing your question?',
	'faq.forumLink': 'Ask it in the forum',

	'socials.title': 'Write to us.',
	'socials.list': 'Socials',

	'sponsors.title': 'Backed by.',
	'sponsors.list': 'Allies and sponsors',

	'notFound.title': 'We could not find that page',
	'notFound.lead': 'The link may be broken or the page may no longer exist. Head back home and pick up from there.',
	'notFound.home': 'Back to the English home',

	'privacy.index': 'Contents',

	'footer.association': 'Student association of the Computer Science program',
	'footer.university': 'Universidad Nacional de Loja',
	'footer.nav': 'Footer',
	'footer.madeBy': 'Site built by {name}, a Computer Science student at UNL.',
	'footer.contact': "Author's contact",
	'footer.portfolio': 'Portfolio',
	'footer.privacy': 'Privacy',
};

export type UiKey = keyof typeof es;
export const dictionaries: Record<Locale, Record<UiKey, string>> = { es, en };

export type Translate = (key: UiKey, vars?: Record<string, string | number>) => string;

export function useTranslations(locale: Locale): Translate {
	const dictionary = dictionaries[locale];
	return (key, vars) =>
		dictionary[key].replace(/\{(\w+)\}/g, (whole, name: string) =>
			name in (vars ?? {}) ? String(vars?.[name]) : whole,
		);
}
