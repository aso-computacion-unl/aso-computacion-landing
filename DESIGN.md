# Design

How ASO Computación looks, moves and speaks.

## Two files, one system

| File | Decides |
| --- | --- |
| This one | The brand for the whole system (colours, typeface, shapes, the isotype, the voice, what was tried and rejected) and the landing (its sections and its motion) |
| `DESIGN.md` in `aso-computacion-admin` | How the forum, the sign-ups and the panel apply it: extra roles, areas, components |

When they disagree about the brand, this file is right. The tokens live in the `@theme` block of `src/styles/global.css`;
when this file and the code disagree, fix one of them in the same pull request.

## The idea

Clean and round, in the spirit of Apple or Stripe: white leads, blue contrasts, real photos do the talking and there are
few words. The one gesture is at the start: **the official isotype opens with the scroll and lets the real people in.**

One sentence carries the home: *Computación se arma contigo*. After it, the page answers two questions for a student:
what do I get (sign-ups and forum, shown working) and what is this place like (photos).

## Colour

One colour scheme. Grounds are flat: no gradient, no glow, no card shadow, no gold. A section picks a ground with
`data-ground`, and text, buttons and focus follow.

| Role | Value | Job |
| --- | --- | --- |
| `paper` | `#FFFFFF` | The main ground, and the cards on the others |
| `wash` | `#E3F4FC` | The second ground (`data-ground="blue"`): hero, the list of sign-ups, news, questions |
| `blue` | `#1B62D1` | **Where you act**: buttons, links, dates. The ground of the forum only (`data-ground="strong"`) |
| `navy` / `ink` | `#0A2A4D` | Titles and text; the ground of what the ASO is, and of the footer |
| `navy-deep` | `#144FAE` | Hover of the blue button, the circle behind the phone of the forum |
| `sky` | `#2BB2E4` | The right bracket, taken seats, avatars. **Never text** |
| `slate` | `#4A6078` | Secondary text on light grounds |
| `pale` | `#F2F8FC` | The quietest surface inside a card |
| `ok` / `ok-wash` | `#17663F` / `#E6F5ED` | Something went well: a saved spot, the best answer |
| `mark` | `#062E5F` | The dark blue of the official isotype |
| `signal` | `#A61B1B` | Errors and the preview banner |
| `call` | `#FF7A45` | **Only** the button that enters sign-ups or the forum, with `ink` text (5.6:1) |

Computed contrast: white on blue 5.6:1, white on navy 14.4, navy on wash 12.8, blue on wash 5.0, slate on
paper 6.4, slate on wash 5.7, `ok` on `ok-wash` 6.2. Sky on white is 2.4: never text.

Rules:

- Neighbouring sections change ground. That change is the separator: no rules, no waves, no borders. White and wash
  alternate, except two pairs that are white in a row: life in photos with what happened, and contact with allies. The
  forum (blue) and what the ASO is (navy) are the only two dark sections.
- No boxes drawn with lines. A card is a flat surface of another colour.

## Type

One family, **Sora** (variable): 600 for titles, dates and names, 400 for text. No heavier weight.

The scale is the only set of font sizes (`--text-*`; Tailwind's defaults are cleared). Sizes are roles, not numbers; the
comment above them says what each one is for. Under 760 px the fluid ones are redefined in one place.

- Every section title is `chapter`; when it is a sentence it keeps its full stop. The two phone demos, which sell a product, use
  `closing`, one step larger; the doors of the forum, `title`, smaller.
- Titles are tight (about -0.035em); text keeps its natural spacing.

## Shape and space

- Buttons are pills. Cards and photos have 28 px corners, a little less on the small ones, up to 44 px on the photo of
  the hero. People and seats are circles.
- Full width: the margin is 3.3 vw, and the content stops growing at 1800 px. No half-empty screen and no narrow column
  floating in a wide one.
- Between sections, 60 to 112 px of air.

## The isotype

The official drawing (`src/assets/brand/`) is never redrawn, recoloured, rotated or tilted, and its parts keep one scale
(`src/lib/isotype/geometry.ts`, unit-tested).

**It appears in two places only**: large in the hero, and as the small brand logo of the header and the footer. Never as
decoration in a section, an inner page, the 404 or the admin.

In the hero it is played by the scroll (`src/lib/isotype/story.ts`, pure and unit-tested; `src/scripts/hero-scroll.ts`):
it opens a little when it is first seen, travels to the centre, and its empty slot grows into the group photo with the
brackets holding it. One line, "Aquí cabemos todos.", and nothing else.

## Sections

In order: hero, sign-ups, forum, life in photos, what happened, news, what the ASO is, board, questions, contact, allies.

**The two products.** Sign-ups and the forum are sold, not illustrated: name, promise, three steps, one button, and beside
them a phone that goes through the real steps. No photos here.

- Every step shown exists in the product. What the phone shows is invented and carries the tag "Ejemplo".
- Under the forum, three doors say what a student may come with: a topic, a team, an idea.
- With activities coming, sign-ups becomes "Tu cupo te espera.": a list of up to four, all alike (date, name, day, seats,
  button), with the photo of the one under the pointer beside it; a phone shows no photos. With none coming it says so and
  invites to suggest one.

**Life in photos.** Four photos in two rows, one large and one small in each. Only a title.

**What happened.** The admin's photos, large: two, then three; on a phone they go sideways. The older ones behind a button.

**The board.** Everybody at one size, alternates included, in one grid with the title in its first cell. Portraits are
black and white, because they were taken in different places; with a pointer over them they return to colour.

**Questions.** All closed at the start, one open at a time.

## Motion

- **The scroll is the only clock.** The hero and the two phones are pinned and play with it: forwards going down,
  backwards going up, still when the visitor is still.
- Two things play by themselves: the entrance of the hero, once, and the way into sign-ups and the forum (`EnterButton`).
  Everything else is still. No entrances on scroll.
- On a wide screen the whole section is pinned; on a phone only the demo, with its current step above it.
- No motion library and no WebGL: transforms and paused Web Animations, so a phone draws the same as a computer.
- **It is optional.** With reduced motion, on a phone held sideways or without JavaScript, the photo stands under the hero
  and each phone shows its result.

## Voice

Spanish that a student would say, with *tú*; short, and about what they get. English is written, not translated.

- People **sign up for an activity**: "Inscribirme", "Conseguir entrada". Not "reservar", not "apartar".
- Seats are **"cupos"**. "Lugar" is only the place where it happens.
- A button says what happens: "Entrar al foro", not "Más información".
- The ways into the two products (`EnterButton`) are the only coral buttons and the only ones that move: a wave leaves
  the button and its arrow pushes, every three seconds; they stop under the pointer and with reduced motion. Everything
  else that acts stays blue, and "Conseguir entrada" is visible in every row.
- Say the state plainly: "Se llenó", "Inscripciones cerradas", "Fecha por confirmar".
- What is an example carries the tag "Ejemplo" and names nobody. Nothing invented is shown as real: no people, no
  counts, no dates, no prizes.
- No sports metaphors, no slang that will age, no exclamation marks to fake enthusiasm.

## Accessibility

- Text 4.5:1, large text 3:1, computed. Focus is a 3 px ring in the colour that reads on its ground (`--focus`).
- Everything that can be pressed is at least 44 × 44 px, except a link inside a sentence.
- The mark and the phones are `aria-hidden`; the words that say the same are in the page.
- Nothing scrolls the page sideways at 320 px, with the longest text the admin accepts.

## Tried and rejected

| What | Why |
| --- | --- |
| Ink on white with a terminal voice, mono labels and `git` jokes (the previous design) | Correct and generic; only those who already program feel addressed |
| Light and dark themes | Two designs to maintain, and neither had a colour of its own |
| The mark rotating, tilting or following the pointer | It stops being the logo |
| Networks, nodes and particles | The image of any technology company |
| Coloured triangles and wedges between sections | Decoration with no cause; they covered people and titles |
| Joining posters into one collage | You could not tell where an activity ended |
| Different data in each poster | Every one had to be learned again |
| Points, ranks, a problem to solve before signing up | "Parece un juego"; it stood between a person and the button |
| Entrances on scroll in every section | They make people wait for what they came to read |
| A story about the forum alone | The ASO is more than its forum |
| Slab and heavy letters, blue with gold and sky together | Loud and dated next to the reference (Apple, Stripe) |
| Blue as the main ground | Heavy; white leads and blue contrasts |
| Plain white with thin rules, and gradients | Flat and lifeless, or generic |
| The brackets around things in every section | "Meter el isotipo en todas las secciones, eso no me gusta" |
| The story told in five beats of text | Too much to read; the photo says it |
| Photos in sign-ups and the forum; then still example cards | They did not say why to enter; then, too generic |
| Phones that play by themselves | The scroll is the clock |
| The board on diagonals, or alternates smaller | Not elegant; nobody is worth less |

## What is missing

- A test on a real iPhone and one with a screen reader.
- `--color-gold` still exists as an alias of blue, for the components that ask for it.
