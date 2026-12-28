# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro (static output) + Tailwind CSS v4 + TypeScript. Motion is a small script of our own, played by the scroll with transforms and paused Web Animations, with no library (none under reduced motion). Hosted on Cloudflare Pages (`aso-computacion-landing.pages.dev`; a custom domain is not set). Tested with Vitest, Playwright with axe-core, and Lighthouse CI. pnpm only.

The landing is one half of a system: the content (events, registrations, news, FAQ, board, socials, sponsors) is edited in the admin (`aso-computacion-admin`) and read at build time through its public API. See the system architecture in the admin repository, `docs/ARQUITECTURA.md`.

## Users

Students of the Computer Science (Computación) program: current students, incoming students, and anyone evaluating the association. Behind them, the board (directiva), who publishes everything from the admin and touches no code.

## Product Purpose

Public site of ASO Computación, the student association of the Computer Science program. It has two jobs: that a student signs up for the next activity, and that they see the association is made of people like them. The first screen says who we are and offers the thing to do now; the scroll then opens the isotype into a photo of the real students. After that come the sign-ups, the forum, life in the program in photos, what the ASO already did, the news, who represents the students, the board and the questions.

## Capabilities and Constraints

- One home page plus a news section (`/novedades`, one page per post, RSS), the privacy policy and a 404; Spanish at `/`, English under `/en/`. Section order (`src/views/HomePage.astro`): hero, Inscripciones, Foro, life in photos, Actividades, Novedades, Nosotros, Directiva, FAQ, Redes, Aliados. Inscripciones is always there: with nothing coming it shows how signing up works and invites to propose something. Actividades, Novedades, Directiva, FAQ and Aliados are left out without content.
- Content comes from the admin at build time. A production build that would fall back to the committed snapshot or to demo content fails on purpose and the previous deployment stays live; local, CI and preview builds use the snapshot and mark demo content with the tag "Ejemplo".
- The landing stores nothing and sets no cookie. Signing up for an event (UNL account or open form) and the forum happen on the admin's origin; the landing lists the four nearest activities (live seats read from the admin), links there, and carries no form. Links to the admin are only ever to the admin's own origin.
- Fixed copy (headline, nav, forum example) lives in `src/data/site.ts` and the UI words in `src/i18n/ui.ts`. Only that fixed copy is translated; admin content stays in Spanish.
- Page copy is in Spanish (audience language) with an English version; code, comments, and docs are in English, except the Spanish-language project guides (README, CONTRIBUTING, SECURITY).
- University: Universidad Nacional de Loja (UNL), Loja, Ecuador. Dates are in Ecuador time (UTC-5).
- Socials: Instagram @aso_computacion, TikTok @aso_computacion_unl, Twitch ASO_Computacion, LinkedIn company page `aso-computacion-unl` (from the admin; the snapshot carries the same four). No Facebook. Contact is by social DMs and the association's email, `contactEmail` in `src/data/site.ts` (footer and structured data).
- One colour scheme: there is no light or dark mode.
- Open: custom domain.

## Brand Commitments

- Name: "ASO Computación".
- Official logo in `src/assets/brand/` (cropped to content; originals were 720x720 UTF-16 Illustrator exports): `logo-color` (light backgrounds), `logo-white` and `logo-white-sky` (navy backgrounds), `isotype-color`, `isotype-white`. `public/favicon.svg` is `isotype-color`; the PNG icons and the share image come from `pnpm assets:brand`. Original logo navy is `#062e5f`, a hair off the palette's `#0A2A4D`; do not recolor brand assets.
- Visual system: **Cielo**, described in [DESIGN.md](DESIGN.md). White leads and blue contrasts, with real photos and few words. The isotype `[ >_ ]` opens with the scroll in the hero, and only there, and its brackets hold the group photo. Flat grounds in white, sky `#E3F4FC`, blue `#1B62D1` and navy `#0A2A4D`; blue marks where to act, and coral `#FF7A45` only the way into sign-ups and the forum.
- Typography: Sora for everything. One type scale of named roles in the `@theme` block of `src/styles/global.css`.
- The mark is always upright, its parts at one scale, and never recoloured. Avoid an institutional look, a gamer look, a terminal voice, network imagery and a generic startup template.
- Board photos live in `src/assets/team/` with metadata stripped. Board order and roles come from the board's roster. Publish only display name and role; the roster's phones, ages, emails, and personal Instagram handles stay out of the repository.

## Evidence on Hand

The repository holds the real logo, the seven board members (name, role, photo), the four social links, the photo of the welcome to first-year students that the hero opens into, photos of student life in `src/assets/vida/` (the people in them agreed, 2026-12-28), and a snapshot of the real events. Real event photos, news and sponsors arrive through the admin. What the phones of sign-ups and the forum show is an illustration: they carry the tag "Ejemplo" and name nobody. The stock photos in `src/assets/demo/` (Unsplash, see `SOURCES.md`) illustrate only the demo events and pillars of the fallback snapshot; an activity or a news story without an admin photo shows none. Never fabricate members, events, dates, or statistics, and never ship demo content to production.

## Product Principles

1. Students first: every section answers what a student gains, and the first screens serve what they came to do.
2. Real over invented: show real people, photos, and activities only; whatever is an example says so.
3. Easy to maintain: future boards must update content from the admin without touching layout code.
4. Fast everywhere: impressive motion must not break low-end phones or reduced-motion preferences; the page works without JavaScript.
5. Accessible: serious and critical axe violations fail CI, in both languages; targets are at least 44 px and nothing scrolls sideways at 320 px.
6. Nothing personal here: the landing collects, stores and sets nothing; people's data lives in the admin.
