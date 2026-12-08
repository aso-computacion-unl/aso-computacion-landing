> Arquitectura de la landing en diagramas: de dónde sale el contenido, cómo se publica, el mapa de la página, el movimiento,
> el camino a la inscripción y el sistema visual. Para empezar, lea el [README](../README.md); el detalle de cada regla está
> en la [referencia técnica](REFERENCIA.md).

# Landing architecture

The landing is a static Astro site. It reads its content from the admin **once, at build time**, renders static pages
and talks to the admin again only from the visitor's browser, for the live seats. Everything a person types (sign-up,
forum) happens on the admin's origin.

This page explains the landing with diagrams. The rules behind each one, with every edge case, are in
[REFERENCIA.md](REFERENCIA.md); the Cloudflare setup is in [DEPLOY.md](DEPLOY.md); how the admin side works is in the
[system architecture](https://github.com/aso-computacion-unl/aso-computacion-admin/blob/main/docs/ARQUITECTURA.md) of the
admin repository.

| Read | To understand |
| --- | --- |
| [System at a glance](#system-at-a-glance) | The three parties and what travels between them |
| [Content flow](#content-flow) | From `GET /api/public/content` to static pages, the fallback and the photos |
| [Build and deploy](#build-and-deploy) | CI, Cloudflare Pages and the three build triggers |
| [The home page map](#the-home-page-map) | The intro, the section order, which sections hide, the next-activity bar, the header and its scroll-spy |
| [Motion](#motion) | How the page stays visible while motion loads, the intro before the hero, the two pins, and when it stays still |
| [Registration path](#registration-path) | How a visitor gets from the landing to the admin's sign-up page |
| [Visual system](#visual-system) | Colour roles, themes and fonts |

## System at a glance

```mermaid
flowchart LR
    subgraph admin["Admin (aso-computacion-admin)"]
        api["GET /api/public/content"]
        seatsApi["GET /api/public/events/seats"]
        pages["/inscripciones/&lt;slug&gt;, /foro"]
        hook["Deploy hook call<br/>after every edit"]
    end
    subgraph cf["Cloudflare Pages"]
        build["pnpm build<br/>(astro build)"]
        dist[("Static site<br/>dist/")]
    end
    visitor(["Visitor's browser"])

    hook -- "POST" --> build
    api -- "read once per build" --> build
    build --> dist
    dist -- "HTML, CSS, JS" --> visitor
    visitor -- "seats, one GET" --> seatsApi
    visitor -- "links: sign up, forum" --> pages
```

Nothing in this repository runs at request time. The only request-time code is the browser script that asks for the
seats (`src/scripts/seats.ts`); the dev-only middleware (`src/middleware.ts`) never runs in a build.

## Content flow

`src/data/content.ts` resolves the content once per build and every component reads it through `getContent(locale)`.

```mermaid
flowchart TD
    env["ADMIN_CONTENT_URL<br/>(PREVIEW_BUILD reads ADMIN_PREVIEW_URL)"] --> load
    load["loadPublicContent<br/>lib/admin-content/load.ts<br/>10 s timeout"] --> valid{"Valid version 1 payload?<br/>validate.ts"}
    valid -- "yes" --> api["source: api"]
    valid -- "no, or URL unset" --> fb["source: fallback<br/>src/data/fallback.json"]
    api --> compose
    fb --> compose
    demo["Demo placeholders<br/>src/data/site.ts"] -. "fallback path only" .-> compose
    compose["composeSiteContent, per locale<br/>compose.ts, map.ts, timeline.ts, news.ts"] --> content["getContent(locale)"]
    origin["adminOriginOf<br/>forum.ts"] --> content
    content --> gate{"Content gate<br/>gate.ts"}
    gate -- "production and fallback or demo" --> fail(["Build fails,<br/>previous deploy stays live"])
    gate -- "otherwise (warns off production)" --> pages(["Static pages<br/>src/views/*.astro"])
```

| Step | Code | What it decides |
| --- | --- | --- |
| Load | `src/lib/admin-content/load.ts` | Fetch with a 10 s timeout; on any failure return the committed `fallback.json` with a reason. Never throws. |
| Validate | `src/lib/admin-content/validate.ts` | The version 1 shape, Cloudinary-only image URLs, https links, caps. One invalid field rejects the whole payload. |
| Preview | `src/lib/admin-content/preview.ts` | With `PREVIEW_BUILD=1` the build reads `/api/public/preview` and **stops** on any failure: it never falls back. |
| Compose | `src/lib/admin-content/compose.ts` | Timeline (upcoming or past from today in Ecuador time), news, board, FAQ, socials, sponsors, the nav links that have content. Demo placeholders only when the source is the fallback. |
| Admin origin | `src/lib/admin-content/forum.ts` | The origin of `ADMIN_CONTENT_URL`, the only host the page links to: forum, events list, seats, sign-up pages. Unknown or unsafe, those links are left out. |
| Gate | `src/lib/admin-content/gate.ts` | A production build (`CF_PAGES_BRANCH` equals `PRODUCTION_BRANCH`, default `main`) fails rather than ship the fallback or demo content. `ALLOW_CONTENT_FALLBACK=1` downgrades that to a warning. |

The full list of fallback reasons and gate messages is in
[REFERENCIA.md](REFERENCIA.md#the-loader-never-throws-the-production-gate-decides).

### Photos: the admin wins

Admin images are Cloudinary URLs rendered as plain `<img>` tags with a Cloudinary `srcset`
(`src/lib/admin-content/cloudinary.ts`); bundled images (the fallback snapshot, the demo photos, the hero) go through
Astro's image pipeline. Both paths render through `src/components/Photo.astro`.

Two pure functions decide which photo the home shows for an activity and for a news story. In both, **the admin's photo
wins**, so changing or removing it in the admin is what the page shows; without one the landing shows a demo photo.

```mermaid
flowchart LR
    entry["Past activity<br/>(commit or merge stop)"] --> has{"Admin photo?<br/>image = event.photos[0]"}
    has -- "yes" --> admin(["Admin photo, admin alt"])
    has -- "no" --> byId{"Demo photo paired<br/>with this activity?"}
    byId -- "yes" --> d1(["That demo photo"])
    byId -- "no" --> byType{"Demo photo for<br/>its type?"}
    byType -- "yes" --> d2(["The type's demo photo"])
    byType -- "no" --> d3(["The default demo photo"])

    story["News story at<br/>list position i"] --> cover{"Admin cover?"}
    cover -- "yes" --> c1(["Admin cover, admin alt"])
    cover -- "no" --> c2(["demoNewsPhotos[i mod 3]"])
```

| Rule | Code | Demo set |
| --- | --- | --- |
| Activity photo | `activityPhoto` in `src/lib/admin-content/activity-photo.ts`, called by `src/components/Commit.astro` for past stops only | `demoActivityPhotos` in `src/data/site.ts`: by activity id, by type (`taller`, `charla`, `evento`, `comunidad`), default |
| News photo | `newsPhoto` in `src/lib/admin-content/news-photo.ts`, called by `src/components/News.astro`, `src/views/NewsIndexPage.astro` and `src/views/NewsPostPage.astro` | `demoNewsPhotos` in `src/data/site.ts`: three photos, one per list position, so stories side by side differ |

The other stops of the track carry no photo: the founding shows its year, HEAD the word «HEAD», an upcoming activity its
date and the last stop the Instagram glyph. The demo photos are stock images (`src/assets/demo/SOURCES.md`) that do not
show the activity or the story, so they render with empty alt text and `aria-hidden`; the frame carries
`data-photo="demo"` or `data-photo="admin"`. The news list and each post use the same rule and list position, so a post
shows the same photo on the home, on `/novedades` and on its own page; the share image of a post is still the admin's
`cover` only.

## Build and deploy

```mermaid
flowchart LR
    pr["Pull request"] --> ci
    subgraph ci["CI: .github/workflows/ci.yml (no secrets, fallback build)"]
        checks["checks<br/>audit, lint, astro check,<br/>prettier, unit + coverage, build"]
        e2e["e2e<br/>Playwright + axe"]
        lh["lighthouse<br/>category budgets"]
    end
    ci --> review["Review, 1 approval"] --> main["main"]
    dep["Dependabot<br/>weekly"] --> pr
    dep -. "minor and patch:<br/>auto-merge when green" .-> main
    main --> cfb["Cloudflare Pages build"]
    adminHook["Admin deploy hook<br/>after an edit"] --> cfb
    daily["daily-rebuild.yml<br/>05:15 UTC"] --> cfb
    cfb --> gate{"Content gate"}
    gate -- "ok" --> live(["New deployment"])
    gate -- "fails" --> old(["Previous deployment<br/>stays live"])
```

| Piece | File | Notes |
| --- | --- | --- |
| CI | `.github/workflows/ci.yml` | Three jobs on every pull request and on `main`. The build has no `ADMIN_CONTENT_URL`, so it uses the fallback and never reaches the admin. |
| Production build | Cloudflare Pages, branch `main` | `pnpm build` into `dist`, with `ADMIN_CONTENT_URL` set in the project. See [DEPLOY.md](DEPLOY.md#cloudflare-pages-project). |
| Admin hook | `CLOUDFLARE_DEPLOY_HOOK_URL` in the admin | Debounced by the admin; a build starts seconds after an edit. |
| Daily rebuild | `.github/workflows/daily-rebuild.yml` | Cron `15 5 * * *` (00:15 in Ecuador): moves "today" forward so past events leave Inscripciones. Keep it after 05:00 UTC. |
| Dependabot | `.github/dependabot.yml`, `.github/workflows/dependabot-auto-merge.yml` | Minor and patch updates, only Dependabot's own verified commits, are approved and squash-merged once the required checks pass; majors wait for a person. |

## The home page map

The order is fixed in `src/views/HomePage.astro` and checked by `e2e/home-layout.spec.ts` (its `ORDER` list). Dashed
blocks are left out when they have nothing to show; the intro and the next-activity bar sit outside `<main>`.

```mermaid
flowchart TB
    intro["Intro (no id, aria-hidden)<br/>curtain: line, 2020 → this year, wordmark"]
    header["SiteHeader<br/>floating pill"]
    subgraph main["main#contenido"]
        hero["#top · Hero<br/>meta strip, headline, actions,<br/>mini ticket, framed photo"]
        ribbon["Ribbon (no id)<br/>next activities, forum, Instagram"]
        nos["#nosotros · Nosotros<br/>manifesto, pillars stage"]
        ins["#inscripciones · Inscripciones<br/>one ticket per upcoming activity"]
        act["#actividades · Actividades<br/>the track, founding → what comes next"]
        nov["#novedades · Novedades<br/>front page of the 3 latest"]
        foro["#foro · Foro<br/>navy band, Google sign-in, 3 threads"]
        dir["#directiva · Directiva<br/>portrait grid"]
        faq["#faq · FAQ<br/>accordion"]
        ideas["#ideas · Ideas<br/>sky band, four ways, photo row"]
        redes["#redes · Redes<br/>rows between hairlines"]
        ali["#aliados · Aliados<br/>hairline logo grid"]
        hero --> ribbon --> nos --> ins --> act --> nov --> foro --> dir --> faq --> ideas --> redes --> ali
    end
    bar["NextBar (no id)<br/>floating: next activity → its ticket"]
    footer["SiteFooter<br/>navy band, «ASO COMPUTACIÓN» wordmark"]
    intro --> header --> main --> bar --> footer

    classDef optional stroke-dasharray: 5 5
    class intro,ins,nov,dir,faq,redes,ali,bar optional
```

| Section | Left out when | Decided in |
| --- | --- | --- |
| Inscripciones | No upcoming activity | `chooseTickets` in `src/lib/registration/tickets.ts`, `src/components/Registrations.astro` |
| Novedades | No news | `latestNews.length` in `HomePage.astro` |
| Directiva | No board members | `team.length` in `HomePage.astro` |
| FAQ | No questions | `faq.items.length` in `HomePage.astro` |
| Redes | No socials | `socials.length` in `HomePage.astro` |
| Aliados | No sponsors | `src/components/Sponsors.astro` |
| Next-activity bar | No upcoming activity | `chooseTickets` in `src/components/NextBar.astro` |
| Intro | Always in the HTML; it only shows when its inline script opts in (see [Motion](#motion)) | `src/components/Intro.astro` |

Inside the hero, the "Ver inscripciones" action and the mini ticket follow Inscripciones: they are left out when nothing is
upcoming (`src/components/Hero.astro`). The ribbon links its activities to their tickets and its Instagram line to `#redes`,
or to the profile when Redes is left out (`src/lib/registration/ribbon.ts`); the last note of Actividades follows the same
rule (`src/components/ActivityGraph.astro`).

**The next-activity bar** (`src/components/NextBar.astro`, `barShows` in `src/scripts/next-bar.ts`) is a navy pill at the
bottom of the window with the nearest activity and «Ver el boleto», linking to that activity's ticket. It shows once the
hero's bottom edge is above 30% of the window, and hides while its ticket or the footer is on screen and while the focused
element sits where the bar would cover it. It works with or without motion (the slide is CSS, dropped under reduced
motion) and never shows without JavaScript.

### Header and scroll-spy

`src/components/SiteHeader.astro` is a floating pill: the brand, the section links in one segmented track, the language
switch and the theme button. Below 1024 px the links fold into a menu (`<details>`) that closes on a chosen link, on
Escape or on a click outside.

The links are `navLinks` in `src/data/site.ts`, filtered by content: Inscripciones (`#inscripciones`, needs a ticket,
`src/data/content.ts`), Actividades (`#actividades`), Novedades (the `/novedades` page, needs news), Foro (`#foro`) and
Directiva (`#directiva`, needs a board, filtered in `compose.ts`). The Novedades link always stays: the news page exists
even without news and says so. On other pages the section links point back to the home (`src/i18n/nav.ts`).

```mermaid
sequenceDiagram
    participant Page as Home page scroll
    participant IO as IntersectionObserver<br/>rootMargin -45% 0 -50%
    participant Links as Track and menu links
    Page->>IO: a section enters or leaves the middle band
    IO->>IO: keep the set of sections in the band
    IO->>Links: last section in the band, in page order
    Links->>Links: aria-current="location" on its links,<br/>removed from the rest
```

The spy runs only on the home page (`data-spy`) and only for `#` links; the Novedades link is a page link and is marked
`aria-current="page"` on `/novedades` and its posts instead. The 404 has no twin in English, so its language button goes
to `/en/` (the `langHref` prop).

### The inner pages

The news list, the posts, the privacy policy and the 404 share the home's tokens and its pill header and footer. Each
opens with `src/components/PageHead.astro` (the 404 draws its own): the hero's mono strip (`.page-strip`, the same rules
as `.hero-meta`), then the title in 8/12 and the lead in 4/12, stacked below 760 px. Below the head they lay out in
twelfths:

| Page | From 1025 px | Below |
| --- | --- | --- |
| `/novedades` (`NewsIndexPage.astro`) | newest post as a lead row (photo 7/12, NUEVO), the rest in two half columns (`NewsCard.astro`) | one column; the cards pair up from 760 px |
| `/novedades/<slug>` (`NewsPostPage.astro`) | 3/6/3: date, hash and `ShareBar` sticky at the left; the photo over 6+3; the prose at 62ch with «Sigue leyendo» (text only) at its right | photo, date and share, prose, related |
| `/privacidad` (`PrivacyPage.astro`) | a sticky numbered index in 3/12; each section a row, heading 3 and text 6 of the remaining 9 | the index above the text, two columns on a tablet |
| 404 (`src/pages/404.astro`) | giant mono 404 with the sky cursor in 5/12 beside the Spanish message; English in its own row under a dashed rule | one column |

The privacy index marks the section being read (`src/scripts/toc.ts`):

```mermaid
sequenceDiagram
    participant Page as Policy scroll or resize
    participant Toc as toc.ts (one frame per change)
    participant Links as Index links
    Page->>Toc: scroll or resize
    Toc->>Toc: tops of the sections, reading line at 25% of the window
    Toc->>Toc: currentSection: last top above the line,<br/>the last section at the end of the page
    Toc->>Links: aria-current="true" on its link, removed from the rest
```

## Motion

Motion is an enhancement on top of a complete static page. These layers decide what moves:

| Layer | File | Role |
| --- | --- | --- |
| Opt-in | inline script in `src/layouts/Layout.astro` | Adds `html.motion` before the first paint unless reduced motion is on; removes it after 3 s if motion has not started (`data-motion-ready`). |
| Intro opt-in | inline script in `src/components/Intro.astro` | Adds `html.is-intro` only with `html.motion`, no `#hash` in the URL and no `aso-intro` key in `sessionStorage` (blocked storage: no intro). |
| Pre-states | `html.motion …` rules in `src/styles/global.css` | Hidden hero lines and frame, the intro curtain (`html.motion.is-intro`), tickets, photos and wordmark letters waiting: only while `html.motion` is set. |
| Plan | `planMotion` in `src/scripts/motion-policy.ts` | Reduced motion loads nothing; otherwise GSAP and ScrollTrigger; Lenis only with a mouse; magnetic buttons with a fine pointer. |
| Choreography | `src/scripts/motion.ts` | Loads the libraries when the browser is idle (1 s at most), sets the off-screen pause, then hands over to the editorial layer. |
| Intro | `playIntro` in `src/scripts/intro.ts` | The curtain, then a promise that lets the hero start. |
| Editorial layer | `src/scripts/editorial-motion.ts` | Hero entrance, section headings, tickets dealt in, news, board and ideas photos, the two pins, the forum band, magnetic buttons, the footer wordmark. |
| Off-screen pause | `motion.ts` (`.is-off` on `.hero` and `.ribbon`), `src/scripts/idle-motion.ts` (`data-idle` on `.tk-list`) | Looping CSS animations (hero cursor, ribbon slide, ticket live dots) stop while their block is off screen. |

```mermaid
sequenceDiagram
    participant L as Layout.astro (inline)
    participant CSS as global.css
    participant M as motion.ts
    participant E as editorial-motion.ts

    alt prefers-reduced-motion
        L->>L: no html.motion
        M->>M: plan.gsap is false, nothing is loaded
    else motion allowed
        L->>CSS: add html.motion (pre-states apply)
        L->>L: start a 3 s timer
        M->>M: wait for idle, import GSAP, ScrollTrigger, Lenis?, SplitText?
        alt started within 3 s
            M->>M: late = false
        else timer fired first
            L->>CSS: remove html.motion (page shows as is)
            M->>M: late = true
        end
        M->>CSS: .is-off on hero and ribbon while off screen
        M->>E: initEditorial({ late })
        E->>E: playIntro, then the hero entrance (only when not late)
        E->>E: headings, entrances, pins, forum band, footer, magnets
        M->>L: data-motion-ready = true (timer no longer removes the class)
        Note over M,CSS: any failure removes html.motion: static page
    end
```

### The intro, then the hero

The intro is a navy curtain over the first screen: a line draws across, the year counts from the founding (2020) to this
year beside «ASO COMPUTACIÓN», then everything lifts and the curtain opens upwards. The hero's entrance waits for it:
`playIntro` returns a promise that resolves as the curtain opens, and `heroIntro` (in `editorial-motion.ts`) also waits
for the headline font (0.9 s at most).

```mermaid
flowchart TD
    start(["Home loads"]) --> rm{"Reduced motion?"}
    rm -- "yes" --> none(["No html.motion:<br/>no intro, static hero"])
    rm -- "no" --> optin{"Intro.astro inline:<br/>#hash in the URL, or<br/>aso-intro already in sessionStorage,<br/>or storage blocked?"}
    optin -- "yes" --> nointro["No is-intro"]
    optin -- "no" --> isintro["html.is-intro:<br/>curtain shows"]
    nointro --> play
    isintro --> play{"playIntro: no is-intro,<br/>motion late, or less than<br/>0.8 s left before 2.9 s?"}
    play -- "yes" --> skip["Curtain removed,<br/>promise resolves now"]
    play -- "no" --> run["Store aso-intro, play<br/>(faster when it started late)"]
    run --> input{"Key, click, wheel,<br/>touch or scroll?"}
    input -- "yes" --> fast["Exit plays fast"]
    input -- "no" --> exit["Exit at its own pace"]
    fast --> open["Curtain opens:<br/>promise resolves"]
    exit --> open
    skip --> hero{"late?"}
    open --> hero
    hero -- "no" --> rise(["Hero lines rise, frame opens,<br/>meta, actions, mini ticket rise"])
    hero -- "yes" --> shown(["Hero stays as revealed"])
```

| Rule | Where |
| --- | --- |
| Once per session: `sessionStorage` key `aso-intro` (`INTRO_SEEN`) | `Intro.astro` (read), `intro.ts` (write) |
| A visit for a section (`location.hash`) never plays it | `Intro.astro` |
| It must be gone before the 3 s reveal fallback: own length 2.2 s, limit 2.9 s from navigation start, not worth playing under 0.8 s (`introPace`) | `intro.ts` |
| The curtain lets pointers through (`pointer-events: none`) and is `aria-hidden` | `global.css`, `Intro.astro` |
| If the fallback removes `html.motion`, the curtain is hidden with it (`html.motion.is-intro .intro`) | `global.css` |

### The two pins

On a wide screen with a real viewport the Actividades track and the Nosotros stage pin while the page scrolls. Both run
under one media query, `PIN_QUERY` in `src/scripts/editorial-motion.ts`:
`(min-width: 64rem) and (min-height: 50rem) and (max-height: 87.5rem)`, that is at least 1024 px wide and 800 to 1400 px
tall. Shorter, the pinned track would not fit with every link on screen; taller, the list already shows whole. Each pin is
set up through `gsap.matchMedia`, so leaving the query undoes it.

| Pin | Section hook | Added class | What happens | Outside the query |
| --- | --- | --- | --- | --- |
| Actividades | `[data-act]` (`ActivityGraph.astro`) | `.is-h` | The section pins and the track slides left; a line draws across, the node of a stop fills as the line passes it, the counter follows. Focus on a link of the track scrolls to where that stop shows. | A vertical list, every stop in the page |
| Nosotros | `[data-us]` (`About.astro`) | `.is-pin` | The section pins and the pillars take turns: lines rise out of their masks, the photo crossfades, a bar and counter follow. Nothing in the stage takes focus. | The framed photo beside the list of pillars |

What a visitor downloads per device is in [REFERENCIA.md](REFERENCIA.md#motion); `e2e/motion-loading.spec.ts`,
`e2e/hero-reveal.spec.ts`, `e2e/intro.spec.ts`, `e2e/activities-opener.spec.ts` and `e2e/entrances.spec.ts` check it.

## Registration path

The landing shows tickets and links; the sign-up itself happens on the admin's event page. Every way in ends at the
ticket anchor `#inscripciones-<slug>` (`ticketAnchor` in `src/lib/registration/tickets.ts`), and every ticket action goes to
`<admin>/inscripciones/<slug>` (`eventUrl` in `src/lib/admin-content/forum.ts`).

```mermaid
flowchart LR
    mini["Hero mini ticket<br/>nearest activity"] --> anchor
    bar["NextBar<br/>nearest activity"] --> anchor
    ribbon["Ribbon item<br/>next three activities"] --> anchor
    card["Actividades stop<br/>upcoming activity"] --> anchor
    anchor["#inscripciones-&lt;slug&gt;<br/>Ticket.astro"] --> mode{"Mode"}
    mode -- "free" --> cal(["«Entrada libre»:<br/>no action, calendar link only"])
    mode -- "unl or open" --> state{"Closed or full?<br/>build time, deadline in the browser,<br/>or the live seats"}
    state -- "yes" --> shut(["«Inscripciones cerradas» or «Sin cupos»:<br/>no sign-up action"])
    state -- "no, unl" --> page(["Inscribirme → &lt;admin&gt;/inscripciones/&lt;slug&gt;<br/>sign in with a UNL account"])
    state -- "no, open" --> page2(["Inscribirme → &lt;admin&gt;/inscripciones/&lt;slug&gt;<br/>open form with Turnstile"])
    seats["seats.ts<br/>GET &lt;admin&gt;/api/public/events/seats"] -. "seats left, full, closed" .-> state
```

| Mode | From the admin | The ticket shows | Code |
| --- | --- | --- | --- |
| `unl` | `registration.mode: "unl"` | "Con cuenta UNL", the seats, the days left and "Inscribirme" to the event page | `ticketMode` in `tickets.ts` |
| `open` | `registration.mode: "open"` | "Con formulario" and the same action; the form lives on the event page | `ticketMode` in `tickets.ts` |
| `free` | `registration: null` | "Entrada libre" with no action, its calendar link if any | `ticketMode` in `tickets.ts` |
| closed or full | a deadline that passed, or seats `closed` / `full` | "Inscripciones cerradas" or "Sin cupos"; the sign-up action and the deadline line are hidden | `Ticket.astro`, `closeTicket` in `src/scripts/ticket.ts` |

A deadline that passed closes the ticket at build time (`registrationClosed` in `src/lib/registration/rules.ts`) and again
in the browser (`src/scripts/ticket-deadline.ts`); a `full` or `closed` answer of the live seats closes it too
(`src/scripts/seats.ts`). Both browser paths call `closeTicket`, which hides `[data-reg-action]` and `[data-reg-extra]`
and asks the motion script to re-measure (`aso:relayout`). A registration whose link is not on the admin's origin is
dropped with a `[registration]` build warning. The section's own call goes to the admin's list of events
(`<admin>/foro/eventos`, `eventsUrl` in `forum.ts`), or, with no known origin, to the nearest ticket that still takes
registrations (`src/components/Registrations.astro`). Details: [REFERENCIA.md](REFERENCIA.md#event-registration).

## Visual system

The landing follows the **"05 · Blanco y tinta"** design: ink on white, sky only as an accent or a fill, hairlines, and
a dark mode that repaints the same roles. All tokens live in the `@theme` block of `src/styles/global.css`, and so do the
component and section styles.

```mermaid
flowchart LR
    stored{"localStorage<br/>aso-theme"} -- "light or dark" --> theme["html data-theme"]
    stored -- "none" --> pref{"prefers-color-scheme:<br/>light?"}
    pref -- "yes" --> theme
    pref -- "no: dark" --> theme
    theme -- "dark" --> dark["navy page, white ink,<br/>sky #2bb2e4"]
    theme -- "light" --> light["white page, navy-deep ink,<br/>sky #0a6f9e"]
```

Components pick a **role**, never a raw colour; the light theme repaints the same roles under
`:root[data-theme='light']`. The theme is set before the first paint by an inline script in `Layout.astro`.

| Role | Dark | Light | Used for |
| --- | --- | --- | --- |
| `navy` | `#053066` | `#ffffff` | Page surface |
| `navy-deep` | `#03224a` | `#e3e9f1` | Alternate surface, tints |
| `ink` | `#ffffff` | `#03224a` | Main text |
| `sky` | `#2bb2e4` | `#0a6f9e` | Accent, links, focus ring (the light value reads as text on white) |
| `action` / `on-action` | `#ffffff` / `#03224a` | `#03224a` / `#ffffff` | Buttons and chips |
| `paper` / `on-paper` | `#ffffff` / `#03224a` | same | Tickets, in both themes |

| Font | Token | Used for |
| --- | --- | --- |
| Mona Sans (variable, width axis) | `font-display` | Titles |
| Inter (variable) | `font-sans` | Body text and UI |
| Geist Mono (variable) | `font-mono` | Dates, labels, short hashes |
| Audiowide | `font-brand` | Loaded, unused since the 404 took the site header |

The navy bands (the forum, the footer) keep their own roles in both themes (`band`, `on-band`), and the Ideas band is
the one sky fill of the page. Font sizes come from one type scale of nine roles (`--text-*` in `@theme`; Tailwind's
defaults are cleared), and vertical rhythm from `--spacing-section` and `--spacing-head`. Use the utilities
(`text-body`, `text-ink`, `bg-navy`, `py-section`), not raw values. No page has red: the `signal` token (`#b7353e`) is
still defined and paints only the preview banner.

---

Checked against the code of the `feat/landing-sobria` branch. When a diagram and the code disagree, the code wins: fix
the diagram in the same pull request.
