# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro (static output) + Tailwind CSS v4 + TypeScript. Motion is GSAP, three.js for the 3D isotype and Lenis smooth scroll, loaded as separate chunks after the hero and only where the device allows (none under reduced motion or without a graphics card, no Lenis on touch). Hosted on Cloudflare Pages (`aso-computacion-landing.pages.dev`; a custom domain is not set). Tested with Vitest, Playwright with axe-core, and Lighthouse CI. pnpm only.

The landing is one half of a system: the content (events, registrations, news, FAQ, board, socials, sponsors) is edited in the admin (`aso-computacion-admin`) and read at build time through its public API. See the system architecture in the admin repository, `docs/ARQUITECTURA.md`.

## Users

Students of the Computer Science (Computación) program: current students, incoming students, and anyone evaluating the association. Behind them, the board (directiva), who publishes everything from the admin and touches no code.

## Product Purpose

Public site of ASO Computación, the student association of the Computer Science program. It has two jobs: that a student signs up for the next activity, and that they see the association is made of people like them. The first screen says who we are and offers the thing to do now; the scroll then tells how an idea becomes an activity and ends on the real sign-ups. After that come the forum, what the ASO already did, the news, who represents the students, the board and the questions.

## Capabilities and Constraints

- One home page plus a news section (`/novedades`, one page per post, RSS), the privacy policy and a 404; Spanish at `/`, English under `/en/`. Section order (`src/views/HomePage.astro`): hero and story, Inscripciones, Foro, Actividades, Novedades, Nosotros, Directiva, FAQ, Redes, Aliados. Inscripciones is always there: with nothing coming it invites to propose something. Actividades, Novedades, Directiva, FAQ and Aliados are left out without content.
- Content comes from the admin at build time. A production build that would fall back to the committed snapshot or to demo content fails on purpose and the previous deployment stays live; local, CI and preview builds use the snapshot and mark demo content with the tag "Ejemplo".
- The landing stores nothing and sets no cookie. Signing up for an event (UNL account or open form) and the forum happen on the admin's origin; the landing shows a poster per activity (live seats read from the admin), links there, and carries no form. Links to the admin are only ever to the admin's own origin.
- Fixed copy (hero, story, nav, forum examples) lives in `src/data/site.ts` and the UI words in `src/i18n/ui.ts`. Only that fixed copy is translated; admin content stays in Spanish.
- Page copy is in Spanish (audience language) with an English version; code, comments, and docs are in English, except the Spanish-language project guides (README, CONTRIBUTING, SECURITY).
- University: Universidad Nacional de Loja (UNL), Loja, Ecuador. Dates are in Ecuador time (UTC-5).
- Socials: Instagram @aso_computacion, TikTok @aso_computacion_unl, Twitch ASO_Computacion, LinkedIn company page `aso-computacion-unl` (from the admin; the snapshot carries the same four). No Facebook. Contact is by social DMs and the association's email, `contactEmail` in `src/data/site.ts` (footer and structured data).
- One colour scheme: there is no light or dark mode.
- Open: custom domain.

## Brand Commitments

- Name: "ASO Computación".
- Official logo in `src/assets/brand/` (cropped to content; originals were 720x720 UTF-16 Illustrator exports): `logo-color` (light backgrounds), `logo-white` and `logo-white-sky` (navy backgrounds), `isotype-color`, `isotype-white`. `public/favicon.svg` is `isotype-color`; the PNG icons and the share image come from `pnpm assets:brand`. Original logo navy is `#062e5f`, a hair off the palette's `#0B2A6F`; do not recolor brand assets.
- Visual system: **Isotipo**, described in [DESIGN.md](DESIGN.md). The isotype `[ >_ ]` is the one object of the page: its brackets hold what the visitor is looking at and its empty slot is the place that is still theirs. Flat grounds in blue `#1440C8`, navy `#0B2A6F`, gold `#F6B418`, pale `#FFE7A3` and white; gold marks where to act.
- Typography: Alfa Slab One for titles, dates and names of activities; Schibsted Grotesk for the rest. One type scale of named roles in the `@theme` block of `src/styles/global.css`.
- The mark is always upright, at one scale, never recoloured and never covered. Avoid an institutional look, a gamer look, a terminal voice, network imagery and a generic startup template.
- Board photos live in `src/assets/team/` with metadata stripped. Board order and roles come from the board's roster. Publish only display name and role; the roster's phones, ages, emails, and personal Instagram handles stay out of the repository.

## Evidence on Hand

The repository holds the real logo, the seven board members (name, role, photo), the four social links, the photo of the welcome to first-year students that closes the story, and a snapshot of the real events. Real event photos, news and sponsors arrive through the admin. The story and the exchanges of the forum are illustrations: they carry the tag "Ejemplo" and name nobody. The stock photos in `src/assets/demo/` (Unsplash, see `SOURCES.md`) illustrate only the demo events and pillars of the fallback snapshot; an activity or a news story without an admin photo shows none. Never fabricate members, events, dates, or statistics, and never ship demo content to production.

## Product Principles

1. Students first: every section answers what a student gains, and the first screens serve what they came to do.
2. Real over invented: show real people, photos, and activities only; whatever is an example says so.
3. Easy to maintain: future boards must update content from the admin without touching layout code.
4. Fast everywhere: impressive motion must not break low-end phones or reduced-motion preferences; the page works without JavaScript.
5. Accessible: serious and critical axe violations fail CI, in both languages; targets are at least 44 px and nothing scrolls sideways at 320 px.
6. Nothing personal here: the landing collects, stores and sets nothing; people's data lives in the admin.
