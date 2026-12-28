> Arquitectura de la landing en diagramas: de dónde sale el contenido, cómo se publica, el mapa de la página, el movimiento
> y el camino a la inscripción. Para empezar, lea el [README](../README.md); el detalle de cada regla está
> en la [referencia técnica](REFERENCIA.md); cómo se ve y por qué, en [DESIGN.md](../DESIGN.md).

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
| [The home page map](#the-home-page-map) | The section order, which sections hide, the header and the inner pages |
| [Motion](#motion) | What moves with the scroll, and when the page stays still |
| [Registration path](#registration-path) | How a visitor gets from the landing to the admin's sign-up page |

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
seats (`src/scripts/posters.ts`); the dev-only middleware (`src/middleware.ts`) never runs in a build.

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
(`src/lib/admin-content/cloudinary.ts`); bundled images (the fallback snapshot, the demo photos) go through
Astro's image pipeline. Both paths render through `src/components/Photo.astro`. The landing's own photos, in `src/assets/hero/`
and `src/assets/vida/`, are placed by `Story.astro`, `Life.astro` and `About.astro`.

A past activity and a news story show **only the admin's photo**, so changing or removing it in the admin is what the page
shows. The landing never puts a stock photo in its place:

| What | With an admin photo | Without one |
| --- | --- | --- |
| Past activity (`src/components/DoneItem.astro`) | the event's first photo, with the admin's alt text | the date of the activity, as large as a photo |
| Upcoming activity (`src/components/Poster.astro`) | from 1101 px, the event's first photo beside the list; none below | the same row, without a photo |
| News story (`News.astro`, `NewsCard.astro`, `NewsPostPage.astro`) | the post's cover, with the admin's alt text | text only, no frame |

A photo that does not load keeps its place, with the name and the date under it. The stock photos of `src/assets/demo/`
belong to the demo events of the fallback snapshot, which a production build refuses to ship; the share image of a post is
the admin's `cover` only.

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

The order is fixed in `src/views/HomePage.astro` and checked by `e2e/home-layout.spec.ts`. Dashed blocks are left out when
they have nothing to show.

```mermaid
flowchart TB
    header["SiteHeader<br/>fixed, takes the ground of the section under it"]
    subgraph main["main#contenido"]
        story["#top · Hero<br/>opens into the group photo"]
        ins["#inscripciones · Inscripciones<br/>four activities at most, or a phone demo"]
        foro["#foro · Foro<br/>a phone demo"]
        doors["Three doors into the forum"]
        life["Life in photos"]
        act["#actividades · Actividades<br/>what already happened"]
        nov["#novedades · Novedades<br/>the 3 latest"]
        nos["#nosotros · Nosotros<br/>who we are, the pillars"]
        dir["#directiva · Directiva<br/>portraits in one grid"]
        faq["#faq · Preguntas"]
        redes["#redes · Redes<br/>email and socials"]
        ali["#aliados · Aliados"]
        story --> ins --> foro --> doors --> life --> act --> nov --> nos --> dir --> faq --> redes --> ali
    end
    footer["SiteFooter<br/>sections, privacy, email, credit"]
    header --> main --> footer

    classDef optional stroke-dasharray: 5 5
    class doors,act,nov,dir,faq,ali optional
```

| Section | Left out when | Decided in |
| --- | --- | --- |
| Inscripciones | Never: with nothing upcoming a phone shows how signing up works, with an invitation to propose something | `choosePosters` in `src/lib/registration/posters.ts`, `src/components/Signups.astro` |
| Doors into the forum | The admin's origin is not known | `forum.url` in `src/components/Forum.astro` |
| Actividades | Nothing has happened yet | `doneActivities` in `src/lib/activities.ts` |
| Novedades | No news | `latestNews.length` in `HomePage.astro` |
| Directiva | No board members | `team.length` in `HomePage.astro` |
| FAQ | No questions | `faq.items.length` in `HomePage.astro` |
| Aliados | No sponsors | `src/components/Sponsors.astro` |

The hero never promises what there is not: "Inscribirme" and the card of the nearest activity show only when somebody can
sign up or something is coming (`openSignups` and `chooseTickets` in `src/lib/registration/tickets.ts`). Otherwise its two
actions are the forum and what the ASO already did.

### The header

`src/components/SiteHeader.astro` is a fixed bar with the brand, four links, the language link and one button. It has no menu:
a phone keeps the first links, without the button, and the footer lists more sections. `src/scripts/nav-ground.ts` gives it the
`data-ground` of the section under it. Links whose section is not on the page are filtered in `src/data/content.ts`, and on other pages the section links point back to the home (`src/i18n/nav.ts`).

### The inner pages

The news list, the posts, the privacy policy and the 404 share the tokens, the header and the footer. Each opens with
`src/components/PageHead.astro` (the title on the sky ground) and continues on a light ground.

| Page | From 1000 px | Below |
| --- | --- | --- |
| `/novedades` (`NewsIndexPage.astro`) | the newest post as a lead row, the rest in columns (`NewsCard.astro`) | one column |
| `/novedades/<slug>` (`NewsPostPage.astro`) | the photo, the prose at 38em with `ShareBar` sticky at its right, then what to read next | photo, prose, share, related |
| `/privacidad` (`PrivacyPage.astro`) | a sticky index beside the text, marking the section being read (`src/scripts/toc.ts`) | the index above the text |
| 404 (`src/pages/404.astro`) | the Spanish message, then the English one, each with its way home | the same |

## Motion

Motion is an enhancement on top of a complete static page. What moves and why is in [DESIGN.md](../DESIGN.md#motion); this is
how it is built.

| Layer | File | Role |
| --- | --- | --- |
| Opt-in | inline script in `src/layouts/Layout.astro` | Before the first paint, on the home, adds `html.moves` (the hero and the phones are pinned) unless reduced motion or a low, wide screen says otherwise. Takes it back after 4 s if `home.ts` never ran. |
| Start | `src/scripts/home.ts` | Starts the hero and the demos when `html.moves` is on, and always the posters and the header. |
| Mark | `src/lib/isotype/geometry.ts`, `flat.ts` | Pure: the official outlines, the path along the mark's own axes, and the walls of the flat drawings that `MarkDefs.astro` prints. |
| Hero | `src/lib/isotype/story.ts`, `src/scripts/hero-scroll.ts` | The first is a pure function of the scroll; the second measures the page and writes the result as transforms and a clip. |
| Phone demos | `src/scripts/demo.ts` | Paused Web Animations over the parts of each phone; the scroll sets their time and marks the current step. |
| By itself | `src/styles/home.css`, `src/styles/cielo.css` | The entrance of the hero, once, and the wave of `EnterButton`. |

**The CSS draws the end, the script plays the way there.** Without the script the group photo stands under the hero and each phone
shows its result, so the page is complete without motion.

```mermaid
flowchart TD
    start(["Home loads"]) --> rm{"Reduced motion,<br/>or a phone held sideways?"}
    rm -- "yes" --> still(["Still page: the photo under the hero,<br/>each phone at its result"])
    rm -- "no" --> pinned["html.moves: the hero and<br/>the phones are pinned"]
    pinned --> ran{"home.ts runs<br/>within 4 s?"}
    ran -- "no" --> still
    ran -- "yes" --> plays(["The scroll plays the hero<br/>and the phones, both ways"])
```

Two things to know before touching it:

- **Pinning.** On a wide screen the whole section of a demo is pinned; at 900 px and below only its `.demo-track`. `demo.ts`
  measures whichever is there.
- **Measuring.** `hero-scroll.ts` measures again when the fonts are ready and when the screen changes size: the photo is framed
  under its title, so a longer title leaves it less room.

`e2e/story.spec.ts` checks how it plays and `e2e/motion-loading.spec.ts` that no device loads a motion library.

## Registration path

The landing shows a row per activity (a poster, in the code) and links; the sign-up itself happens on the
admin's event page. Every action of a poster goes to `<admin>/inscripciones/<slug>` (`eventUrl` in `src/lib/admin-content/forum.ts`).

```mermaid
flowchart LR
    hero["Hero: card of<br/>the nearest activity"] --> wall
    cta["Hero: Inscribirme"] --> list
    wall["#inscripciones<br/>Signups.astro, Poster.astro"] --> mode{"Mode"}
    mode -- "free" --> cal(["«Entrada libre»:<br/>calendar link only"])
    mode -- "unl or open" --> state{"Closed or full?<br/>build time, deadline in the browser,<br/>or the live seats"}
    state -- "yes" --> shut(["«Inscripciones cerradas» or «Se llenó»:<br/>no action, the poster goes last"])
    state -- "no" --> page(["Conseguir entrada → &lt;admin&gt;/inscripciones/&lt;slug&gt;<br/>UNL account or open form"])
    seats["posters.ts<br/>GET &lt;admin&gt;/api/public/events/seats"] -. "left, full, closed" .-> state
    wall -- "Ver todas" --> list(["&lt;admin&gt;/inscripciones"])
```

| Mode | From the admin | The poster shows | Code |
| --- | --- | --- | --- |
| `unl` | `registration.mode: "unl"` | "Conseguir entrada" | `ticketMode` in `tickets.ts` |
| `open` | `registration.mode: "open"` | "Conseguir entrada" | `ticketMode` in `tickets.ts` |
| `free` | `registration: null` | "Entrada libre", its calendar link if any | `ticketMode` in `tickets.ts` |
| closed or full | a deadline that passed, or seats `closed` / `full` | "Inscripciones cerradas" or "Se llenó" where the button was | `Poster.astro`, `close` in `src/scripts/posters.ts` |

A deadline that passed closes the poster at build time (`registrationClosed` in `src/lib/registration/rules.ts`) and again in
the browser; the live seats close it too. In the browser the closed ones go last. A registration whose link is not on the
admin's origin is dropped with a `[registration]` build warning. Details: [REFERENCIA.md](REFERENCIA.md#event-registration).

---

When a diagram and the code disagree, the code wins: fix the diagram in the same pull request.
