// Puts the pieces together: the resolved content (admin API or fallback snapshot) plus the landing's own copy and,
// on the fallback path only, the demo placeholders. Pure: `now` and the bundled-image lookup are passed in.
import type { Locale } from '../../i18n/locales';
import type { LoadedContent } from './load';
import {
	toBoard,
	toFaqItems,
	toFreeCommands,
	toImpact,
	toPillars,
	toSite,
	toSocials,
	toSponsors,
	toTestimonials,
	type MapContext,
} from './map';
import type {
	FaqCommand,
	FaqItem,
	ImpactStat,
	NewsItem,
	Pillar,
	SiteCopy,
	Social,
	Sponsor,
	TeamMember,
	Testimonial,
	TimelineEntry,
} from './model';
import { latestNews, toNews } from './news';
import { sortEvents, toTimelineEntry, todayInEcuador } from './timeline';

// What the landing owns in code: its copy and the demo placeholders.
export interface Baseline {
	site: SiteCopy;
	navLinks: { label: string; href: string }[];
	demo: {
		// Dated placeholder events; their kind is derived from the date like any other event.
		events: Omit<TimelineEntry, 'kind'>[];
		pillars: Pillar[];
		faqItems: FaqItem[];
	};
}

export interface SiteContent {
	source: LoadedContent['source'];
	site: SiteCopy;
	navLinks: { label: string; href: string }[];
	timeline: TimelineEntry[];
	pillars: Pillar[];
	faqItems: FaqItem[];
	// True while the FAQ shown is the demo placeholder set (drives the section's "demo" tag).
	faqIsDemo: boolean;
	// Free commands of the FAQ terminal, in order, named apart from every FAQ topic.
	faqCommands: FaqCommand[];
	team: TeamMember[];
	socials: Social[];
	// Every news item, newest first, and the few the home shows.
	news: NewsItem[];
	latestNews: NewsItem[];
	// Social proof (S9). There is no demo set for these: an empty list hides its section.
	impact: ImpactStat[];
	testimonials: Testimonial[];
	sponsors: Sponsor[];
}

export function composeSiteContent(options: {
	loaded: LoadedContent;
	baseline: Baseline;
	now: Date;
	resolveLocal: MapContext['resolveLocal'];
	// Language of the landing's own words; Spanish when omitted.
	locale?: Locale;
}): SiteContent {
	const { loaded, baseline, now, resolveLocal, locale = 'es' } = options;
	const { content, source } = loaded;
	// Placeholders are a fallback-path concern: once the admin answers, its content is the whole truth.
	const withDemo = source === 'fallback';
	const ctx: MapContext = { today: todayInEcuador(now), resolveLocal, locale };

	const demoEntries: TimelineEntry[] = withDemo
		? baseline.demo.events.map((entry) => ({
				...entry,
				kind: entry.date && entry.date >= ctx.today ? 'upcoming' : 'commit',
			}))
		: [];
	const entries = sortEvents([
		...sortEvents(content.events).map((event) => toTimelineEntry(event, ctx)),
		...demoEntries,
	]);
	const timeline = [
		...entries.filter((entry) => entry.kind === 'upcoming'),
		...entries.filter((entry) => entry.kind !== 'upcoming'),
	];
	const team = toBoard(content.board, ctx);

	const pillars = content.pillars.length > 0 || !withDemo ? toPillars(content.pillars, ctx) : baseline.demo.pillars;
	const faqIsDemo = withDemo && content.faqs.length === 0 && baseline.demo.faqItems.length > 0;
	const faqItems = faqIsDemo ? baseline.demo.faqItems : toFaqItems(content.faqs);
	const faqCommands = toFreeCommands(
		content.commands,
		faqItems.map((item) => item.topic),
	);
	const socials = toSocials(content.socials);

	const news = toNews(content.news, ctx);

	// The news page always exists (without news it says so), so its link stays; a section anchor goes with its section.
	const hasContent: Record<string, boolean> = {
		'#faq': faqItems.length > 0,
		'#directiva': team.length > 0,
		'#redes': socials.length > 0,
	};
	const navLinks = baseline.navLinks.filter((link) => hasContent[link.href] ?? true);

	return {
		source,
		site: toSite(baseline.site, content.settings),
		navLinks,
		timeline,
		pillars,
		faqItems,
		faqIsDemo,
		faqCommands,
		team,
		socials,
		news,
		latestNews: latestNews(news),
		impact: toImpact(content.impact),
		testimonials: toTestimonials(content.testimonials, ctx),
		sponsors: toSponsors(content.sponsors, ctx),
	};
}
