# Design

How ASO Computación looks, moves and speaks. It describes the landing, which already works this way, and it is written so
the admin and its student pages (sign-ups, forum) can follow it. The tokens live in the `@theme` block of
`src/styles/global.css`; when this file and the code disagree, fix one of them in the same pull request.

## The idea

The isotype of the ASO is a piece of code: `[ >_ ]`. Two brackets, a prompt and an empty slot. The design uses it as a
thing with a job, not as decoration: **the brackets hold what you are looking at, and the empty slot is the place that is
still yours.** Around it everything is plain: flat grounds, enormous words, real photos.

One sentence carries the home: *Computación se arma contigo*. The story under it shows it happening: somebody has an
idea, others answer, it gets a date, the seats fill, and the last empty seat opens into the photo of the real people.

## Colour

One colour scheme. Grounds are flat: no gradient, no glow, no card shadow. A section picks a ground with `data-ground`,
and text, buttons and focus follow.

| Role | Value | Job |
| --- | --- | --- |
| `blue` | `#1440C8` | The main ground: hero, story, forum, contact |
| `navy` / `ink` | `#0B2A6F` | Text on light grounds and their buttons; the ground of what already happened, and of the footer |
| `gold` | `#F6B418` | **Where you act.** The ground of Inscripciones, the button on blue and navy, the big dates |
| `pale` | `#FFE7A3` | A quiet light ground (questions, workshops); hover of the gold button |
| `paper` | `#FFFFFF` | Answers, news, reading; text on blue and navy |
| `slate` | `#4A5A85` | Secondary text on paper and pale |
| `line` | `#D5DBEA` | Hairlines on paper |
| `blue-soft` | `#A9BFFA` | The sentences of the forum that are not open. Large text only |
| `sky` | `#2BB2E4` | The right bracket. **Never text** (2.4:1 on white) |
| `mark` | `#062E5F` | The dark blue of the official isotype |
| `signal` | `#A61B1B` | Errors and the preview banner |

Measured contrast: white on blue 8.1:1, white on navy 13.3, navy on gold 7.3, navy on pale 10.9, slate on paper 6.8. Gold
on blue is 4.4: fine for large text, not for running text.

Rules:

- One gold thing per view is the thing to do. If everything is gold, nothing is.
- Neighbouring sections change ground. That change is the separator: no waves, no diagonals, no rules between sections.
- Inside a list, one 2 or 3 px rule in the colour of the text separates rows.

## Type

| Face | Token | For |
| --- | --- | --- |
| Alfa Slab One | `font-display` | Titles, dates and names of activities. Never running text, never under 24 px |
| Schibsted Grotesk (variable) | `font-sans` | Everything else, 500 to 800 |

The scale is the only set of font sizes (`--text-*`; Tailwind's defaults are cleared). Sizes are roles, not numbers:
`hero`, `beat`, `closing`, `chapter`, `date-lead`, `date`, `voice`, `prompt`, `reply`, `poster-lead`, `poster`, `title`,
`lead`, `name`, `fact`, `body` (18 px, 17 on phones), `secondary` (16), `label` (14). The comment above them says what each
one is for. Under 760 px the fluid ones are redefined in one place.

- **Size says what matters.** On a poster the date is about four times the name. Do not solve hierarchy with boxes.
- Every section title is `chapter`, a sentence, with its full stop: "Lo que ya hicimos."
- Corners are 4 px on what you can press, square on everything else.

## The isotype

The official drawing (`src/assets/brand/`) is never redrawn, recoloured or cropped. In the page it has volume, and these
rules keep it being the logo (`src/lib/isotype/geometry.ts`, unit-tested):

1. **Always upright.** It never rotates, tilts or turns to the pointer. The camera is orthographic, so its front is
   always the official outline.
2. **One volume.** The depth goes to the lower right along the 2:1 axis of the mark, a third of its stroke. One light, one
   direction of shadow.
3. **One scale.** The four parts grow together. A bracket is never stretched to fit a box: it slides.
4. **It opens along its own axes.** The brackets travel on the mark's diagonal, never freely, and keep their order.
5. **Nothing is covered.** A part never crosses a word, a card, another part or the edge of the screen. The one exception
   is the photo of the story, which grows over everything.
6. **Every appearance has a job.** If a section reads the same without the mark, it goes without it. News, board and
   questions have none.
7. **The content causes the motion.** A bracket moves because what it holds grew, changed or was chosen. Nothing moves
   only because it scrolled into view.
8. **The slot is empty.** `_` is an outline that blinks slowly: the place to write, the free seat. It is never filled with
   an icon.

Where it works today: whole in the hero and in the contact section; open around the idea in the story; around the poster
that leads; around the open exchange of the forum; around the activity you chose; as quotation marks around what the
ASO is; and around the title of the inner pages. The chevron alone is the sign of a way forward (section links, the open
question).

On light grounds use the dark version, on blue and navy the white one. At small sizes (the header, a table, an email) use
the flat official file, not the volume.

## Sections

**Head.** Title at the left; at most one line under it; at the right, one outlined button to the place that has the rest.

**Posters.** One activity, one separate poster on gold, never touching another: 20 px or more between them on a computer,
14 on a phone. All say the same things in the same order and place: date, name, one sentence, day and place, seats, the
button and what it takes. Read one and you can read them all.

- The leading one is the nearest you can still go to: full width, blue, its photo at the right. The others are pale for
  a workshop, blue for a talk and navy for the rest.
- One activity: it takes the row. Two: the second one goes under it. Three: two share the row. More: the rest are named in
  one line and the admin's list has them all.
- No photo: the date and the colour carry it. A missing time, place or sentence takes its line with it.
- Seats: "Quedan 13 cupos", "Últimos 2 cupos", "27 ya se inscribieron" and the bar, only when the admin answered. Full, it
  goes last and says "Se llenó" where the button was.
- Nothing coming: the prompt asks "¿Y si hacemos _?" and leads to the forum. It is an invitation, not an error.

**Exchanges.** The forum is three sentences somebody could say. One is open at a time, with its question and what came
back: an answer, people who joined, the ASO. They are examples and say so.

**What happened.** Names at one side, one photo at the other, in the photo's own proportion. On a phone the photo opens
under its name. Five at rest, the older ones by year.

**People.** Real portraits, in colour, with the same face size, stepping along both diagonals of the mark.

## Motion

- Things that arrive decelerate; 0.45 to 0.55 s for something that opens, under 0.2 s for a colour. The same curve
  everywhere (`--ease-out`).
- What the visitor does answers at once and can be interrupted by the next click. A pointer that only passes over a name
  changes nothing.
- The story depends only on the scroll: it plays the same down and up, and says one thing at a time.
- The button somebody pressed stays under their finger.
- One loop exists on the whole site: the empty slot blinking.
- **It is optional.** With reduced motion, without WebGL, on a machine that would draw it with the processor, on a phone
  held sideways or without JavaScript, the page is complete and still: the story becomes five stills and the brackets are
  flat drawings in the same place. No motion library is downloaded then.

## Voice

Spanish that a student would say, with *tú*; short, and about what they get. English is written, not translated.

- People **sign up for an activity**: "Inscribirme", "¿A cuál vienes?". Not "reservar", not "apartar".
- Seats are **"cupos"**. "Lugar" is only the place where it happens.
- A button says what happens: "Entrar al foro", not "Más información".
- Say the state plainly: "Se llenó", "Inscripciones cerradas", "Fecha por confirmar".
- What is an example carries the tag "Ejemplo" and names nobody. Nothing invented is shown as real: no people, no
  counts, no dates, no prizes.
- No sports metaphors, no slang that will age, no exclamation marks to fake enthusiasm.

## Accessibility

- Text 4.5:1, large text 3:1, computed. Focus is a 3 px ring in the colour that reads on its ground (`--focus`).
- Everything that can be pressed is at least 44 × 44 px, except a link inside a sentence.
- Everything the pointer does, the keyboard and the finger do too. What opens is a real button with `aria-expanded`.
- The mark, the seats of the story and the 3D canvas are `aria-hidden`; the words that say the same are in the page.
- Nothing scrolls sideways at 320 px, with the longest text the admin accepts.

## In the admin and the student pages

The same system, quieter:

- Forms, tables and lists go on `paper`, with `ink` text and `line` hairlines. Blue and gold are for the head of a page
  and for the one thing to do.
- One `font-display` title per page. Labels, inputs and tables are `font-sans`, 16 px or more.
- The brackets may hold **one** thing per page: the activity you are signing up for, your confirmed place. Flat is enough
  there; the volume is not needed.
- States use words first and colour second: `signal` only for errors.
- The page of an activity starts like its poster: date, name, day and place, seats. Someone who comes from the landing must
  see they arrived.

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
