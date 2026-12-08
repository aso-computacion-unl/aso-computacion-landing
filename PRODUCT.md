# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro (static output) + Tailwind CSS v4 + TypeScript. Motion is GSAP with ScrollTrigger plus Lenis smooth scroll, loaded as separate chunks after first paint and only where the device allows (none under reduced motion, no Lenis on touch). Hosted on Cloudflare Pages (`aso-computacion-landing.pages.dev`; a custom domain is not set). Tested with Vitest, Playwright with axe-core, and Lighthouse CI. pnpm only.

The landing is one half of a system: the content (events, registrations, news, FAQ, board, socials, sponsors) is edited in the admin (`aso-computacion-admin`) and read at build time through its public API. See the system architecture in the admin repository, `docs/ARQUITECTURA.md`.

## Users

Students of the Computer Science (Computación) program: current students, incoming students, and anyone evaluating the association. Behind them, the board (directiva), who publishes everything from the admin and touches no code.

## Product Purpose

Public site of ASO Computación, the student association of the Computer Science program. It is story first: right after the hero it says who we are, then the agenda (sign up for an activity, see what we did and what is coming, read the news), then the forum and the board, and the questions and ways to take part last. The first screen still serves the tasks: its two actions go to the sign-ups and the forum, a mini ticket shows the nearest activity, and a floating bar keeps that activity one click away while scrolling. It also invites ideas and feedback.

## Capabilities and Constraints

- One home page plus a news section (`/novedades`, one page per post, RSS) and a 404; Spanish at `/`, English under `/en/`. The inner pages (the news list and posts, the privacy policy, the 404) speak the home's language and use the wide screen: the hero's mono strip, a giant or display title with its lead beside it, then a grid in twelfths (the news as a lead row and two half columns; a post with its date and share column beside the prose; the policy with a numbered index beside its sections; the 404's giant numeral beside the Spanish message, the English one below). Section order (`src/views/HomePage.astro`): Hero, Ribbon, Nosotros, Inscripciones, Actividades, Novedades, Foro, Directiva, FAQ, Ideas, Redes, Aliados; Inscripciones, Novedades, Directiva, FAQ, Redes and Aliados are left out without content. A once-per-session intro plays before the hero where motion runs.
- Content comes from the admin at build time. A production build that would fall back to the committed snapshot or to demo content fails on purpose and the previous deployment stays live; local, CI and preview builds use the snapshot and mark demo content with a "demo" tag.
- The landing stores nothing and sets no cookie. Signing up for an event (UNL account or open form) and the forum happen on the admin's origin; the landing shows tickets (live seats read from the admin), links there, and carries no form. Links to the admin are only ever to the admin's own origin.
- Fixed copy (hero, manifesto, nav, contribute section, forum section, structural timeline entries) lives in `src/data/site.ts`. Only that fixed copy is translated; admin content stays in Spanish.
- Page copy is in Spanish (audience language) with an English version; code, comments, and docs are in English, except the Spanish-language project guides (README, CONTRIBUTING, SECURITY).
- University: Universidad Nacional de Loja (UNL), Loja, Ecuador. Dates are in Ecuador time (UTC-5).
- Socials: Instagram @aso_computacion, TikTok @aso_computacion_unl, Twitch ASO_Computacion, LinkedIn company page `aso-computacion-unl` (from the admin; the snapshot carries the same four). No Facebook. Contact is by social DMs and the association's email, `contactEmail` in `src/data/site.ts` (footer and structured data).
- Two themes repaint the same colour roles: light ("blanco y tinta", ink on white) and dark (navy page, white ink). The first visit follows `prefers-color-scheme` (dark when the system does not ask for light); the header button stores the choice.
- Open: custom domain.

## Brand Commitments

- Name: "ASO Computación".
- Official logo in `src/assets/brand/` (cropped to content; originals were 720x720 UTF-16 Illustrator exports): `logo-color` (light backgrounds), `logo-white` and `logo-white-sky` (navy backgrounds), `isotype-color`, `isotype-white`. `public/favicon.svg` is `isotype-color`; the PNG icons and the share image come from `pnpm assets:brand`. Original logo navy is `#062e5f`, a hair off the palette's `#053066`; do not recolor brand assets.
- Visual system: the "05 · Blanco y tinta" design. Components pick a colour role, never a raw colour; the tokens are in the `@theme` block of `src/styles/global.css` and the light theme repaints them under `:root[data-theme='light']`.
  - Ink on white: in the light theme the page (`navy` role) is white and the ink (`ink`) is navy-deep `#03224a`; in the dark theme the page is navy `#053066` and the ink is white. Actions (`action` / `on-action`) are solid ink: navy-deep with white text in light, white with navy-deep text in dark.
  - Tech Sky `#2bb2e4` (`sky`) is only an accent or a fill: the focus ring, text selection, small marks, the upcoming dates of Actividades, and the Ideas band (`stub`, the one sky fill of the page). On white it never sets text in its brand value: the light theme uses a deeper `#0a6f9e` so it reads at 4.5:1.
  - Navy bands (`band`, `on-band`): the forum section and the footer stay navy with white text in both themes.
  - Paper (`paper` / `on-paper`): the tickets are white paper with navy ink in both themes.
  - Hairlines (the ink at low opacity) and ink rules separate rows and cells; photos are grayscale; no glow and no soft shadow.
  - No red on any page. The red `signal` token (`#b7353e`) is still defined and only paints the preview banner.
- Typography: one type scale of nine roles (`display`, `giant`, `section`, `title`, `lead`, `body`, `secondary`, `label`, `small`) and nothing else; every section title uses `giant`, except Ideas, Foro and FAQ, which use `section`. Only the hero headline and the footer wordmark are fitted to their box instead. Display: Mona Sans, GitHub's variable typeface (`font-display`, expanded to 125% and heavy for titles; a narrow light cut at 75% sets the second voice of split titles). Body and UI text: Inter (`font-sans`). Labels, dates, chips and short hashes: Geist Mono (`font-mono`). The brand display face, "Audiowave" in the brand brief and implemented as Audiowide (pending confirmation), is still loaded as `font-brand`, but no page sets it since the 404 took the site header.
- Visual language: an editorial page, ink on white, with titles set as masked lines that rise into place. The association's history is a track from the founding to HEAD (the current board) to what comes next; a little `git` vocabulary stays (`git log --grep=` over the activity filters, HEAD, `$ whoami` in the footer credit). Tickets are paper stubs with a perforation. Avoid an institutional/university look, a gamer/neon/glitch look, and a generic startup template.
- Board photos live in `src/assets/team/` with metadata stripped. Board order and roles come from the board's roster. Publish only display name and role; the roster's phones, ages, emails, and personal Instagram handles stay out of the repository.

## Evidence on Hand

The repository holds the real logo, the seven board members (name, role, photo), the four social links and a snapshot of the real events. Real event photos, news and sponsors arrive through the admin. What is still placeholder is marked `demo` and shown with a tag: the join section copy (pending the board's approval), the forum section's example threads, and the stock photos in `src/assets/demo/` (Unsplash, see `SOURCES.md`), which the home shows for a past activity or a news story the admin gave no photo, and in the Ideas photo row on the fallback path. Never fabricate members, events, dates, or statistics, and never ship demo content to production.

## Product Principles

1. Students first: every section answers what a student gains, and the first screens serve what they came to do.
2. Real over invented: show real people, photos, and activities only; whatever is an example says so.
3. Easy to maintain: future boards must update content from the admin without touching layout code.
4. Fast everywhere: impressive motion must not break low-end phones or reduced-motion preferences; the page works without JavaScript.
5. Accessible: serious and critical axe violations fail CI, in both themes and both languages; targets are at least 44 px and nothing scrolls sideways at 320 px.
6. Nothing personal here: the landing collects, stores and sets nothing; people's data lives in the admin.
