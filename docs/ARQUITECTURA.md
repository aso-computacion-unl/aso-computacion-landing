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
| [Motion](#motion) | What loads and when, the story, the 3D mark, and when the page stays still |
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
(`src/lib/admin-content/cloudinary.ts`); bundled images (the fallback snapshot, the demo photos, the hero) go through
Astro's image pipeline. Both paths render through `src/components/Photo.astro`.

A past activity and a news story show **only the admin's photo**, so changing or removing it in the admin is what the page
shows. The landing never puts a stock photo in its place:

| What | With an admin photo | Without one |
| --- | --- | --- |
| Past activity (`src/components/DoneItem.astro`) | the event's first photo, with the admin's alt text | the date of the activity, as large as a photo |
| Upcoming activity (`src/components/Poster.astro`) | the event's first photo | the date and the colour carry the poster |
| News story (`News.astro`, `NewsCard.astro`, `NewsPostPage.astro`) | the post's cover, with the admin's alt text | text only, no frame |

A photo that does not load gives its place to the date (`src/scripts/activities.ts`). The stock photos of `src/assets/demo/`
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
        story["#top · Hero and story<br/>pinned while it plays"]
        ins["#inscripciones · Inscripciones<br/>three posters at most, or an invitation"]
        foro["#foro · Foro<br/>three sentences, one exchange open"]
        act["#actividades · Actividades<br/>what already happened"]
        nov["#novedades · Novedades<br/>the 3 latest"]
        nos["#nosotros · Nosotros<br/>who we are, the pillars"]
        dir["#directiva · Directiva<br/>portraits on both diagonals"]
        faq["#faq · Preguntas"]
        redes["#redes · Redes<br/>email and socials"]
        ali["#aliados · Aliados"]
        story --> ins --> foro --> act --> nov --> nos --> dir --> faq --> redes --> ali
    end
    footer["SiteFooter<br/>sections, privacy, email, credit"]
    header --> main --> footer

    classDef optional stroke-dasharray: 5 5
    class act,nov,dir,faq,ali optional
```

| Section | Left out when | Decided in |
| --- | --- | --- |
| Inscripciones | Never: with nothing upcoming it becomes the invitation to propose something | `choosePosters` in `src/lib/registration/posters.ts`, `src/components/Signups.astro` |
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
on a phone it keeps the first links and the footer has all the sections. `src/scripts/nav-ground.ts` gives it the
`data-ground` of the section under it; over the pinned story it has no ground of its own. Links whose section is not on the
page are filtered in `src/data/content.ts`, and on other pages the section links point back to the home (`src/i18n/nav.ts`).

### The inner pages

The news list, the posts, the privacy policy and the 404 share the tokens, the header and the footer. Each opens with
`src/components/PageHead.astro` (the title between the brackets, on blue) and continues on a light ground.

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
| Opt-in | inline script in `src/layouts/Layout.astro` | Before the first paint adds `html.js` and, on the home, `html.moves` (the story is pinned) unless reduced motion or a low, wide screen says otherwise. Takes it back after 4 s if `home.ts` never ran. |
| Plan | `planMotion` in `src/scripts/motion-policy.ts` | Which visitor gets motion and which gets Lenis. The inline script takes the same decision; `motion-boot.test.ts` keeps both equal. |
| What works alone | `src/scripts/home.ts` | Posters, forum, activities and header, with no library. Then, after the hero's entrance and when the browser is idle (or at the first sign of the visitor), asks for the motion. |
| Motion | `src/scripts/home-motion.ts` | GSAP, the 3D mark, Lenis with a mouse. One loop draws everything, only when something changed. Adds `html.has-scene`, which hides the flat drawings. |
| Mark | `src/lib/isotype/geometry.ts`, `src/scripts/mark-scene.ts` | The first is pure: outlines, volume, the only transforms allowed. The second draws it with three.js. |
| Story | `src/lib/isotype/story.ts`, `src/scripts/story.ts` | The first is a pure function of the scroll; the second measures the words and writes the result on the page. |
| Brackets | `src/scripts/pairs.ts` | Keep each pair on what its section holds. |
| Opening and closing | `src/scripts/fold.ts`, `voices.ts`, `activities.ts` | One open at a time, without moving the button under the finger. |

**The CSS places, the 3D follows.** Every place where the mark can stand is a flat official drawing laid out by the CSS
(`MarkDefs.astro`, `Arms.astro`). The scene reads those places and draws over them, so the page is the same with and without
it.

```mermaid
flowchart TD
    start(["Home loads"]) --> rm{"Reduced motion,<br/>or a phone held sideways?"}
    rm -- "yes" --> still(["Still page: five stills,<br/>flat brackets, nothing loaded"])
    rm -- "no" --> pinned["html.moves: the story is pinned,<br/>the hero comes in with CSS"]
    pinned --> gpu{"WebGL on a graphics card?<br/>(asked when idle)"}
    gpu -- "no" --> still
    gpu -- "yes" --> load["Import GSAP, three.js, Lenis?<br/>and build the mark in small steps"]
    load -- "fails" --> still
    load --> scene(["html.has-scene: the 3D takes<br/>the place of the flat drawings"])
    scene -- "context lost" --> still
```

Three limits to know before touching it:

- **Loading.** Building and compiling the mark at once blocked a slow phone for more than half a second. `MarkScene.prepare`
  does it in steps and `warm` compiles without blocking; keep heavy work out of the constructor.
- **Processors drawing 3D.** Chrome can run WebGL without a graphics card at about 3 frames per second. `hasGraphics` in
  `home.ts` reads the name of the renderer and leaves those visitors on the still page. Playwright and CI are such a
  machine: `withGraphics` in `e2e/support/page.ts` says otherwise for the specs that need the motion.
- **Measuring.** The story measures its words with the fonts ready. Text added to it has to fit `storyLayout` in both
  languages.

What a visitor downloads per device is in [REFERENCIA.md](REFERENCIA.md#motion); `e2e/motion-loading.spec.ts` and
`e2e/story.spec.ts` check it.

## Registration path

The landing shows posters and links; the sign-up itself happens on the admin's event page. Every action of a poster goes to
`<admin>/inscripciones/<slug>` (`eventUrl` in `src/lib/admin-content/forum.ts`).

```mermaid
flowchart LR
    hero["Hero: button and card<br/>of the nearest activity"] --> wall
    wall["#inscripciones<br/>Signups.astro, Poster.astro"] --> mode{"Mode"}
    mode -- "free" --> cal(["«Entrada libre»:<br/>no action, calendar link only"])
    mode -- "unl or open" --> state{"Closed or full?<br/>build time, deadline in the browser,<br/>or the live seats"}
    state -- "yes" --> shut(["«Inscripciones cerradas» or «Se llenó»:<br/>no action, the poster goes last"])
    state -- "no" --> page(["Inscribirme → &lt;admin&gt;/inscripciones/&lt;slug&gt;<br/>UNL account or open form"])
    seats["posters.ts<br/>GET &lt;admin&gt;/api/public/events/seats"] -. "left, signed up, full, closed" .-> state
    wall -- "Ir a inscripciones" --> list(["&lt;admin&gt;/inscripciones"])
```

| Mode | From the admin | The poster shows | Code |
| --- | --- | --- | --- |
| `unl` | `registration.mode: "unl"` | "Inscribirme" and "Entras con tu cuenta @unl.edu.ec." | `ticketMode` in `tickets.ts` |
| `open` | `registration.mode: "open"` | "Inscribirme" and "Sin cuenta: solo cuatro datos." | `ticketMode` in `tickets.ts` |
| `free` | `registration: null` | "Entrada libre", its calendar link if any | `ticketMode` in `tickets.ts` |
| closed or full | a deadline that passed, or seats `closed` / `full` | "Inscripciones cerradas" or "Se llenó" where the button was | `Poster.astro`, `close` in `src/scripts/posters.ts` |

A deadline that passed closes the poster at build time (`registrationClosed` in `src/lib/registration/rules.ts`) and again in
the browser; the live seats close it too. The nearest activity still open leads. A registration whose link is not on the
admin's origin is dropped with a `[registration]` build warning. Details: [REFERENCIA.md](REFERENCIA.md#event-registration).

---

When a diagram and the code disagree, the code wins: fix the diagram in the same pull request.
