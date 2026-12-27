// What the landing components render. The admin payload (types.ts) is mapped into these in map.ts / compose.ts.
import type { ImageMetadata } from 'astro';

// A bundled image (Astro optimizes it from its metadata) or a remote Cloudinary one, which carries the width and
// height the admin reported (see cloudinary.ts and components/Photo.astro).
export type Photo = { src: ImageMetadata; alt: string } | { src: string; width: number; height: number; alt: string };

export const activityTypes = ['taller', 'charla', 'evento', 'comunidad'] as const;
export type ActivityType = (typeof activityTypes)[number];

// upcoming: dated today or later. commit and merge: what already happened; a merge lists highlights.
export type TimelineKind = 'upcoming' | 'commit' | 'merge';

// S8: how people sign up for an upcoming event. Only what the card needs. `href` is the admin's event page
// (`/inscripciones/<slug>`), for both modes: `unl` signs in there and `open` fills the form there. The seats left are not
// known (the site is static): `capacity` is the total.
export interface EntryRegistration {
	mode: 'unl' | 'open';
	href: string;
	capacity?: number;
	// ISO UTC instant after which registration is closed (exclusive).
	deadline?: string;
}

// S8: the values of a schema.org Event (Ecuador time, -05:00); the landing adds the rest from the entry itself.
export interface EntrySchema {
	startDate: string;
	endDate?: string;
	location?: string;
	// The admin's event page (the registration entry point).
	registrationUrl?: string;
}

export interface TimelineEntry {
	// Stable slug.
	id: string;
	kind: TimelineKind;
	// The date in the page's language ("14 abr 2026"), when there is one.
	stamp?: string;
	title: string;
	description?: string;
	// ISO date (YYYY-MM-DD).
	date?: string;
	// "month": only the month is confirmed. `date` is then the first of that month, used to order the entry only.
	datePrecision?: 'month';
	// Category: it picks the colour of the poster.
	type?: ActivityType;
	// The admin's playful commit message. Not shown.
	msg?: string;
	// What the event had inside (the admin's highlights), listed after its description.
	branch?: { name: string; commits: { id: string; title: string }[] };
	// DEMO CONTENT: placeholder entry (invented title, date and photo), shown with the "Ejemplo" tag.
	demo?: boolean;
	// Practical details. Only what is actually known.
	meta?: { hora?: string; lugar?: string; para?: string };
	// The admin's mark for its main events. Not used by the design.
	featured?: boolean;
	// The photo shown with the event.
	image?: Photo;
	// Every photo of the event (the first one is `image`); the structured data takes the first remote one.
	gallery?: Photo[];
	// Optional link. External URLs (http...) open in a new tab.
	href?: string;
	hrefLabel?: string;
	// S8, upcoming events only.
	registration?: EntryRegistration;
	// The admin's `.ics` download.
	calendarHref?: string;
	schema?: EntrySchema;
}

export interface Pillar {
	id: string;
	word: string;
	title: string;
	text: string;
	image?: Photo;
	demo?: boolean;
}

export interface NewsItem {
	slug: string;
	// Site path of the item's own page.
	href: string;
	title: string;
	summary: string;
	// The Markdown subset as the admin sends it: render it with markdown.ts, never as HTML.
	body: string;
	// YYYY-MM-DD, for <time datetime> and ordering.
	date: string;
	// The date as the chips show it ("20 oct 2026").
	stamp: string;
	cover?: Photo;
}

export interface FaqItem {
	// Slug shown as `git help <topic>`.
	topic: string;
	q: string;
	a: string;
}

// A free command of the FAQ terminal, typed by its exact name (S6).
export interface FaqCommand {
	name: string;
	// One line, shown in `help` and in the guide list.
	description: string;
	// Multi-line text the shell prints.
	output: string;
}

export interface TeamMember {
	// Public display name. Never add phone, age, email or personal handles here (S4).
	name: string;
	role: string;
	photo: Photo;
}

export interface Social {
	// Short lowercase platform id, shown like a git remote name.
	remote: string;
	label: string;
	handle: string;
	href: string;
	note?: string;
	blurb?: string;
}

export interface SiteCopy {
	name: string;
	tagline: string;
	// The hero title, one entry per line.
	headline: string[];
	description: string;
	about: string;
}

// S9: a headline number. `value` is free text, shown big as written.
export interface ImpactStat {
	value: string;
	label: string;
}

export interface Testimonial {
	quote: string;
	name: string;
	role: string;
	photo?: Photo;
}

export interface Sponsor {
	name: string;
	logo: Photo;
	// Absolute https URL; without it the logo is not a link.
	href?: string;
}
