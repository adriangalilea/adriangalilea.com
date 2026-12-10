# adriangalilea.com

Next.js personal site.

**Drafts: the split is confidentiality, not draft-ness.** The repo is public but the site keeps drafts unpublished, so WIP that's fine being publicly visible can be committed here as we see fit. **Private drafts go to `~/Documents/drafts/` (iCloud) and never touch this repo.**

`pnpm dev` to run
`pnpm lint` (checks, writes nothing; the gate)
`pnpm fix` (biome's fixes and formatting, written to the files)
`pnpm format`
`pnpm build`

A fresh clone needs two things once per machine, both gitignored: `vercel link --yes --project adriangalilea-com --scope adriangalileas-projects` (the Vercel project, for `vercel env pull` and CLI ops), and the paid files opened with `SEALED_KEY=$(op read 'op://Private/sealed key/credential') node --experimental-strip-types scripts/sealed.mts open`, without which `pnpm lint` fails.

Commits are conventional, `type(scope): description`; `.githooks/commit-msg` refuses anything else, wired once per clone with `git config core.hooksPath .githooks`. `pnpm lint` is the gate and it covers `package.json` too; the `avatar.json` sidecars under `content/` are written by ui's `mise portrait` and excluded from it.

## Design references

- https://wsocial.news/ — style/visual reference
- https://read.cv/ — style/visual reference (defunct)

## Quality standard

Fix root causes, not symptoms. When something breaks, trace it to the actual mechanism (e.g., React portal event bubbling, not "add another stopPropagation"). Understand framework internals — surface-level API knowledge isn't enough.

Use the right tool for the job: React state for things that drive renders, refs for internal bookkeeping and gesture tracking, direct DOM mutations for 60fps animations. Native event listeners when React's abstractions get in the way (passive wheel events). Centralize invariants in one place (a single clamping effect) instead of scattering guards across every call site.

Every interactive component must handle all input methods: mouse, trackpad, touch, keyboard. Don't ship a gesture that only works on one device. Clamp everything — bounds, scales, thresholds. Guard against ghost interactions: drags shouldn't trigger clicks, closing overlays shouldn't trigger navigation, releasing outside a boundary shouldn't dismiss. Test the edges: drag past bounds, resize mid-interaction, switch from two fingers to one.

Keep CSS in Tailwind unless there's a specific reason not to. One hook for one interaction — don't split coupled state across multiple hooks to look clean. Expose the minimum API surface needed.

## Quotes are the `@ag/quote` pair, not a local component

A quote is drawn by ONE module at three weights and as a link preview, and all of it
comes from the registry at ui.adriangalilea.com (`components.json` maps `@ag`):
`components/ui/quote.tsx` + `quote.css` (the web card: `feature` on a quote's own page,
`prose` inside `Card` in the feed and in `ContentQuote` embeds) and `lib/quote-card.ts`
(the rules and `renderQuoteSvg`, the 1200×630 still `lib/og.ts` rasterizes). Refresh a
copy with `mise add quote` run in the ui checkout: it installs the item AND its whole
dependency tree from the local build, so `quote-card` can never lag behind `quote.tsx`.
Never edit the copies, fix the registry and re-add. `app/tokens.css` is the `@ag/tokens`
copy, imported from globals.

**Everything the card needs from a portrait's pixels is ASSET PREPARATION, not a build
step.** `content/quotes/<author>/avatar.json` sits beside each `avatar.png` and holds
the two FACTS the card needs — `focus` (where the subject sits, from Vision) and
`average` (the picture's mean colour, RGB). The tone is derived at build by `toneFrom`,
pure arithmetic, so a rule change in the registry needs no re-annotation. `mise portrait` (ui repo) writes it when
it crops; `mise portraits content/quotes` writes any that are missing and never
overwrites one, so a value set by hand stays. `lib/content.ts` reads it into
`Folder.portrait` → `AuthorInfo.portrait`, and warns at build for a portrait without
one. Portrait placement reads the sidecar without decoding. Media preparation
uses Sharp before the Next build; it does not rerun Vision or portrait annotation.

The author's face in an attribution is `components/ui/avatar.tsx` (`@ag/avatar`),
positioned on the sidecar's `focus` and ringed in the tone; with the sidecar's `size` it
opens the portrait ALONE, captioned with the name (`LightboxSolo` per face: its own
provider, so a feed of faces is never one reel). The opener comes from the page:
`LightboxPortraits` (`@ag/lightbox`) wraps the content in `app/layout.tsx`; without it a
face is a link to the image. **Every picture on the site opens through `@ag/lightbox`, alone**: article
figures and page covers via `Zoomable`, the corner button on a feed card via
`ExpandButton`, both in `components/media-lightbox.tsx` (a client module, because the
trigger's `render` element must be made on the client side). The lightbox needs a
picture's natural size, which the body's preparation measures (below). Remote images
are shown, not opened. Pull items from the local ui checkout with
`mise run add <item> <site>`: it serves the local registry to shadcn, which resolves
the dependency graph. Run the site's formatter on installed files afterward.

What the site supplies beyond that: the words with markdown stripped, the formatted date
(`noteDate` in `lib/content.ts`), and a rasterizer. `lib/og.ts` renders the still with
**resvg**: it takes font FILES, so the three voices resolve to the faces they
name — Tinos (`lib/fonts/`, Apache 2.0, the same face `--font-quote` loads for the
page), Geist and Geist Mono from the `geist` package. **The quotes' face is Tinos, never
Instrument Serif**: the heading face is a condensed display serif and was illegible at
reading size the moment the quote inherited `--font-serif`; the item reads its own
`--font-quote` token, the site maps it to Tinos (next/font) and `SERIF_CH` in
`lib/faces.ts` is Tinos's measured advance. EVERY note gets an OG card, Adrian's own
included, on the neutral ground. A page or folder with a cover gets the cover contained
over a blurred fill of itself, drawn by sharp from the cover file (an `og.png` beside
the content wins; a video cover previews with its poster). Which pieces have a card and
where it is served is `ogImagePath` (`lib/content.ts`), read by the metadata and by the
preparation step.

**The cards are static files, never a route.** `scripts/prepare.mts` draws every card
before `next build` to `public/og/<slug>.jpg` (JPEG q85: the grain and the photographs
made 750 KB PNGs; 50 KB now, indistinguishable at preview size), kept in
`.next/cache/prepare/og` under a hash of everything drawn, so a deploy draws only what
changed. A card served by a function or a prerender is a function run or an ISR read per
crawler fetch, plus Fast Origin Transfer; a file in `public/` is neither. resvg runs only
there, which is why it is a dev dependency.

## Content Architecture

All content lives in `content/` as `.md` or `.mdx` files. Three content types, determined by frontmatter + body length:

### Note

No `title` in frontmatter. Body must be <= 280 chars (`quotes/` and `predictions/`
are exempt). Renders as a short card.

```yaml
---
publishedAt: 2026-02-06
---
~~The everything APP~~ → The everything API
```

Has an optional `source` field (URL string) used for quotes.

### Page

Has `title` in frontmatter. Body can be any length. This is a blog post / article.

```yaml
---
title: "What is the best language for vibe coding?"
publishedAt: 2026-02-09
description: "Python vs Rust vs Elixir."
tags:
  - ai
  - python
---

Article body here...
```

**Do NOT put an h1 (`#`) in the body.** The `title` frontmatter field already renders as the page heading. An h1 in the body creates a duplicate title.

### Folder (Project)

A directory with `index.md` containing `type: folder` in frontmatter. Groups child content.

```yaml
---
type: folder
title: streamlit-shortcuts
description: Keyboard shortcuts for Streamlit buttons
status: shipped
links:
  github: https://github.com/adriangalilea/streamlit-shortcuts
---
```

Children live as sibling files or subdirectories inside the folder.

## Frontmatter Reference

### All content types

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `publishedAt` | date | null | When it went on the site. Required for content to appear in feeds. |
| `isDraft` | boolean | false | Hidden from listings but still accessible by URL. |
| `isPublished` | boolean | true | `false` = dropped at parse, never rendered. |

### Page only

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `title` | string | **required** | Presence of title is what makes it a Page (vs Note). |
| `description` | string | null | Subtitle / meta description. |
| `tags` | string[] | [] | Used for filtering and recommendations. |
| `updatedAt` | date | null | Second date beside the published one; the card shows it only when later. |

### Note only

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `tags` | string[] | [] | Same as Page. |
| `source` | string | null | URL attribution (used for quotes). |
| `estimatedDate` | string | null | When the words were said (`"~500 BC"`). Shown instead of `publishedAt`, on the page and the OG card. |
| `verdict` | `"pending"` \| `"partial"` \| `"confirmed"` \| `"missed"` | null | A prediction's outcome badge. |
| `deadline` | string | null | When a prediction resolves. |

### Folder only

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `type` | `"folder"` | **required** | What makes it a Folder. |
| `title` | string | directory name | Display name. |
| `description` | string | null | One-liner. |
| `status` | `"soon"` \| `"shipped"` \| `"lab"` \| `"sunset"` | null | Project status badge. |
| `links` | Record<string, string> | {} | Named URLs. Keys like `github`, `site`, etc. |
| `feedThrough` | boolean | false | Children bubble up to the parent's parent (used for quotes). |

## How to create content

### Standalone page (most common)

Single `.md` file at `content/my-slug.md`:

```
content/my-slug.md
```

Slug = filename without extension. URL = `/my-slug`.

### Page with cover

Convert to a directory with `index.md` + `cover.*`:

```
content/my-slug/
  index.md
  cover.webp
```

### Page inside a project folder

```
content/my-project/
  index.md           # type: folder
  my-page.md         # a Page child
  my-page/           # OR: a Page child with its own cover
    index.md
    cover.webm
    poster.webp      # static preview for animated cover
```

### Quote (Note inside feedThrough chain)

```
content/quotes/
  index.md                        # type: folder, feedThrough: true
  satoshi-nakamoto/
    index.md                      # type: folder, feedThrough: true
    avatar.png                    # author avatar
    on-timestamps.md              # Note (no title, has source URL)
```

Embed in other content with `<ContentQuote slug="quotes/satoshi-nakamoto/on-timestamps" />`.

## Covers

`resolveCover()` scans for `cover.*` in the content directory (not `public/`). Priority: `.png .webp .jpg .jpeg .gif .avif .mp4 .webm .mov`. Only a directory's `index.md` owns the cover, poster, avatar and `og.png` beside it; a sibling `.md` in the same directory owns none of them.

For animated covers (gif/video), place a `poster.*` image alongside for the static crossfade preview. Poster priority: `.webp .jpg .jpeg .png .avif`.

An animated cover takes its dimensions from the poster; without one the grid sizes the
card as 16:9 and the build warns once.

MP4 and WebM are supported. Feed videos loop during hover/focus; article videos
play once on arrival, hold the final frame, then loop on a fresh hover/focus.
Controls are opt-in in the shared component. Native GIFs retain their encoded loop
behavior; prepare them as video when a finite play-once or boomerang is needed.

## Media in articles

Place media files next to the `.md` file in the content directory. `scripts/prepare.mts` copies the media beside every published piece to the same path under `public/` before `dev` and `build` (nothing beside an `isPublished: false` piece is served), so a file's URL is its path in `content/`: `./x.png` in `content/foo/index.md` becomes `/foo/x.png`. `lib/content.ts` only reads; it writes nothing.

## A piece's body: prepared markdown, no MDX runtime

A body is markdown with a few tags, prepared by ui's `markdown-prepare` (`lib/markdown.ts`) and drawn by ui's `markdown` (`components/markdown.tsx`, `Body`). One parse gives everything: the table of contents and the page's anchors (one rule, so they agree), the plain words (a note's description, its OG card, the note length rule), the `<ContentQuote>` count, and every local picture measured from `content/` (a picture not on disk fails the build as content loads, so a broken post never ships). The tags a piece may name are `TAGS` in `lib/markdown.ts`; any other throws, and a tag's props are literals (strings, numbers, arrays and objects of them, `data={[…]}`), read as data, never run. A code block is ui's `code` block, coloured at build, so no highlighter reaches a reader; a fence asks for numbered or marked lines (```` ```ts showLineNumbers {2,4-6} ````). A drawn tree is kept in `.next/cache/content-markdown` under a hash of its source, the pipeline and the pictures in it.

The look is ui's `markdown` (it was drawn from this site): the site passes only its reading measure (`leading-[1.8]`, its body colour). What the site draws its own way: links inside the site through `Link`, pictures through its loader and blur, a picture alone on its line as a figure (its italics underneath as the caption) opening in the lightbox, and quotations in its serif measure. A quotation's last line `- Plato` names who said it. A tag on its own line draws itself, out of the look's reach (`[data-embed]`). A body set inside a quote or a feed card takes `QUOTED`, the words of what holds it.

## Embeds: posts from Telegram and X

Write the tag in any content file, then run `pnpm embed`:

```
<Telegram url="https://t.me/jardindigital/236" />
<Tweet url="https://x.com/Mappletons/status/2101560333441610133" />
```

`pnpm embed` (`scripts/embed.mts`) finds every such tag, fetches the facts of any post
not kept yet and downloads its pictures: `data/embeds/<kind>/<key>.json` and
`public/embeds/<kind>/<key>/`, both committed. A kept post is never refetched (it is
what the post said when quoted); trash its JSON to refresh. The build only READS: a tag
with no facts throws "run `pnpm embed`", so a deploy never depends on Telegram or X.
Telegram's CDN paths are signed and expire, which is why pictures are always kept;
tweet video stays on X's CDN, its poster is kept.

The drawing is the registry's: a channel post is `@ag/telegram-chat` (one message,
frameless, frozen, via `postScript` from `lib/telegram-chat-post.ts`), a post on X is
`@ag/tweet`. `components/embeds.tsx` only reads the facts and places them. Keys and
paths live in `lib/embeds.ts`.

**`@ag/telegram-chat`, `@ag/tweet`, `@ag/github`, `@ag/lightbox` and `@ag/player` are paid items (`@ag/chat` is free),
and this repo is public, so their files are committed sealed** (`scripts/sealed.mts`, ui's `@ag/sealed`): each file
opening with an @ag paid or studio line is ignored by git and committed encrypted beside
itself (`<file>.sealed`). `pnpm build` opens them with `SEALED_KEY` (Vercel; 1Password
"sealed key"), `pnpm lint` fails on a stale copy or a tracked file, and `pnpm seal`
re-seals after `mise add` or an edit. What to seal is read off the files' first line,
never listed.

## Syndication: a piece also goes out on X and on Telegram

The site is the origin. A piece is published here first, then posted on X and to the Telegram channel `@jardindigital`, and the piece links to each post.

1. Publish: commit the piece with its `publishedAt` and deploy.
2. `pnpm syndicate --dry-run` shows what would go out to each place, as X will count it, and what it costs. Nothing is asked or posted.
3. `pnpm syndicate` posts each due piece, oldest first, to each place it has not gone to, and writes each post's address to `data/syndication.json`.
4. Commit `data/syndication.json`. The next deploy shows an "X" and a "Telegram" link in the piece's date row.

What is due (`scripts/syndicate.mts`): every piece `listed()` returns (`lib/content.ts`, the same pieces the RSS feed and the sitemap offer) that is mine, published on or after the book's `since`, and missing from the book for at least one place. A quote is someone else's words and is never posted. `since` is there so the pieces that predate the book do not all go out at once.

What goes out on X: a note whole, as its own text; a page as its title and its address. A note's Markdown is made into plain text by the posting tool (a link becomes its words and its address). A note's one picture, alone on its line, goes out attached to the post, with the Markdown's description as its description: a picture that says nothing of what it shows stops the run, and so does a second picture. A note that embeds another (`<ContentQuote>`) is refused, and the run stops there.

What goes out on Telegram: the same plain words X gets (the script takes them from a dry run of `x`, so the two never differ), then the piece's address on this site, and the note's picture when it has one. A link costs nothing there, so the post always points back.

The posting itself is not in this repo. The script runs `x post` and `tgbot post`, my own command-line tools for X and for a Telegram channel. Each holds its own session, checks the text (X refuses one over 280 as X counts it), and asks me before it posts. The script holds no key and reads none, and the build never calls either: it only reads the book (`lib/syndication.ts`).

`data/syndication.json` is `{ "since": "YYYY-MM-DD", "pieces": { "<slug>": { "x": { "id", "url", "at" }, "telegram": { … } } } }`. To post a piece again somewhere, delete the post there and remove that entry.

Open: on X the link runs one way, from the piece to its post. A note's post there does not link back to the site. The way to add it is a reply under the post holding the piece's address, so the note stays clean; X prices a post with a link at about thirteen times a plain one, which is why it waits.

## Blur placeholders

`scripts/prepare.mts` makes a blur data URL for every local image (ui's
`prepareMedia`) into `.next/cache/prepare/blur.json`, before `dev` and `build`.
`next build` keeps `.next/cache` and Vercel restores it before each deploy. Each blur
is kept under a hash of the image's bytes and the recipe (`lib/prepare-media.ts`,
sharp's versions), never its mtime, which a fresh clone resets: an unchanged image is
never redone, a changed processor redoes all. Restart dev after adding media.

## Feed lanes

Every grid of cards (a collection, the related grid under a piece) is `components/lanes.tsx`, a thin layer over ui's `arrange`: each card rendered ONCE in date order, placed in lanes by its measured height with the grid lanes rule of ui's `arrangement` (the lane with the highest bottom, lanes within 0.15 of a lane's width counted level, ties taken in reading order), the first placement run before the page is painted, so nothing moves once shown. What is the site's own there: a lane about 280 px wide (as many as fit, no breakpoints), the gap, and the hairline between cards on a phone. The tag filter (`?tag=`) is arrange's `filter`, read and written with `useArrangeFilter`/`setArrangeFilter`, never `useSearchParams`, which would make the whole feed render on the client only.

## X-ray cards

Folders without a cover render as "x-ray" cards showing a preview of their top child. Folders with a cover render as regular cards.

## View Counts

View counts are **client-side only**. Pages are 100% static (SSG via `generateStaticParams`), view counts hydrate after load.

**Feed/collection pages**: `ViewCountsProvider` wraps the grid, fetches all counts in one batch `GET /api/views/batch?slugs=a,b,c`. Each card renders `<FeedViewCount slug={...} />` which reads from React context.

**Individual pages**: `<ViewCounter slug={...} />` fetches its own count from `GET /api/views/{slug}`.

Both answer with `VIEWS_CACHE` (`lib/visit-store.ts`: `s-maxage=300`, `stale-while-revalidate`), so the CDN serves counts and a function runs at most once per URL every five minutes per region. Comments and who is signed in are asked only once a reader is within a screen of them (ui's `useNear`, `WithSession`): a reader who never reaches a page's foot runs neither `/api/comments` nor `/api/auth/get-session`.

**Counting** is the page sensor's (`components/page-sensor.tsx`, ui's `page-sensor`): every page read is posted to `/api/events`, where the ui registry's `visits` (`lib/visits.ts`, a copy refreshed with `mise add visits` from the ui checkout; the site's store settings in `lib/visit-store.ts`) keeps it in the shared Turso `metrics` database as the site `adriangalilea.com` (ui.adriangalilea.com writes there too, so a visit across both is one visit). A note's count is how many visits read it, all time, each once, the site's own never (`visits_views`, read with `readViews`): a number with nothing of who. A note is read in a feed, as a tweet in a timeline: its card carries `data-view={note.path}` and counts once half of it is on screen; opening its page counts too, never twice in one visit. A page (an article) counts when opened: its card is a preview. No cookie, nothing stored in the browser; the caller is hashed with a salt of the day that is deleted when the day ends, so no row can be traced to anyone afterwards, and a browser asking not to be tracked (GPC, Do Not Track) sends nothing. Never store a hash of an IP that outlives the day: one without a deleted salt is reversible from the IP, which makes it personal data. Reading the visits (paths, where readers go, one visit as a trace) is the garden desk's (untitled.garden/admin). Env: `METRICS_DATABASE_URL` and `VISITS_AUTH_TOKEN` (the visits tables only: read, add, update, delete).

### Why not `"use cache"` + Suspense (PPR)?

We tried server-side `"use cache"` with `cacheLife("minutes")` on `getViewCounts`. Problems:
1. Awaiting it in `CollectionView` blocked the entire page render (no Suspense boundary around it).
2. Moving it behind Suspense requires the cached data to flow into already-rendered cards, which means either context injection from a streamed component (complex) or per-card Suspense boundaries (N cache entries).
3. In dev, `"use cache"` doesn't cache reliably so every load hit the DB.

Client-side fetch is simpler, makes pages truly static (CDN-cacheable, zero server work), and view counts are non-critical enhancement data that every major site loads after paint.

### `cacheComponents` is OFF

Nothing uses `"use cache"` currently. `getAllContent()` scans once per process (module-level memoization in `lib/content.ts`) and writes nothing.

## Clickable card pattern (`clickable-wrapper.tsx`)

A feed card is ui's `@ag/card-link` through the site's router: a click anywhere opens the card's page, ⌘/Ctrl or the middle button open a new tab, a link or button inside does its own thing (a cover video that only plays is part of the card), a click that ends a text selection goes nowhere, and the innermost card wins. Every card carries ONE real `<a href>` to its own page (`Link`): a page's or folder's title, a note's meta line, a quote's date (the quote's `permalink`, as a post's timestamp is its link; a quote with no date carries it on its meta line instead, named "<author> quote"). That link is what a crawler follows, what the keyboard reaches (the card is no tab stop, so one place is one stop) and what "copy link" acts on. Wrapping the whole card in `<a>` is not possible: cards hold other links (the author, the comments) and buttons (the lightbox), and interactive content inside an `<a>` is invalid HTML. What the site adds is the context its cover video reads hover and focus from (`useCardInteraction`). A behaviour every card should have goes into `card-link` in ui, never into this wrapper.

## Links prefetch on intent

Every internal link is `Link` from `components/ui/link.tsx`, ui's `link` item (biome's `noRestrictedImports` refuses `next/link` anywhere else): it prefetches once the pointer rests on it, the keyboard reaches it or a finger lands, never as it scrolls into view. Every page is static, and next/link prefetches a static route whole on sight, so the header's name made every page load fetch the home's feed payload (294 KB uncompressed, 3 requests; a quote page fetched the home, `/quotes` and the author's folder, 570 KB). Now a page load prefetches nothing. ui's own site draws its links with the same item.

## Sitemap and robots

`app/sitemap.ts` lists the home, every published piece (a `publishedAt`, not a draft, inside no draft folder), every folder something published lives in, and `/privacy`, with `lastModified` from the content's own dates (a page's `updatedAt` when later; a folder's newest piece; the home's newest of all). Tags are a filter of the same page (`?tag=`), never pages, so none is listed. `app/robots.ts` allows everything but `/api/` and points at the sitemap.

## Writing voice

When writing posts on my behalf, match my tone. Reference: `content/shapes-of-knowledge/index.md` (unfinished but representative). Short sentences. Conversational. Bold for emphasis. No em-dashes. No filler. Say things once. If it sounds like a blog post template, rewrite it.

## External Content Sources

Writing drafts and project notes live in several places outside this repo. This section tracks what's been imported and what's still pending.

### Imported (duplicates still exist at source)

These were copied into `content/` and adapted. The originals at source are stale duplicates.

| Content | Source(s) |
|---|---|
| `memory-is-not-an-afterthought.md` | `~/self/writing/notes/memory-is-not-an-afterthought.md` |
| `the-xy-problem.md` | `~/self/writing/references/xy-problem.md` |
| `why-i-hate-apple.md` | `~/self/writing/notes/xdg-over-apple.md` + `~/Documents/writings/notes/why_I_hate_apple.md` |
| `backstory.md` | `~/Documents/writings/Obsidian Vault/site/Adrian Galilea.md` |
| `quotes/` (Carmack, Ango, Peterson) | `~/self/writing/references/{carmack-constraints,ango-style-constraint,peterson-rules-freedom}.md` |
| `magic-sleeve/` | `~/Documents/writings/Obsidian Vault/site/blog/Magic Sleeve.md` + `~/Documents/quests/main/_adriangalilea/MagicSleeve/IMG_0247.jpeg` + Squarespace export |

### Not yet imported

#### Essays / opinion pieces
- `~/Documents/writings/blog/blog/writings/posts/accesibility_is_all_you_need.md` - "We don't need new standards for AI" (CLAUDE.md/llm.txt/MCP are wrong, accessibility is the answer). Sub-essays in `atoms/` directory.
- `~/Documents/writings/blog/blog/writings/posts/its_simpler.md` - "It's always simpler" (tiny stub)
- `~/Documents/writings/notes/why_I_hate_taskwarrior.md` - Taskwarrior rant
- Jordan B. Peterson zoom call (no source file yet)
- Ramih Baiteh (Carrefour CEO) email — congratulated Adrian's ideas (no source file yet)

#### Squarespace export (HTML versions of old posts)
- `~/Documents/media/hemeroteca/Squarespace-Wordpress-Export-03-04-2024.xml` — contains HTML versions of: 1ALPHA, Vvalue, Optimal auto-compounding on DeFi, Non-Fungible Thoughts (NFT's), Magic Sleeve (imported). Cross-reference with Obsidian Vault versions below.

#### Old project writeups (Obsidian Vault)
- `~/Documents/writings/Obsidian Vault/site/blog/1ALPHA.md` - Gaming platform project (2013-2020)
- `~/Documents/writings/Obsidian Vault/site/blog/Non-Fungible Thoughts (NFT's).md` - NFT opinion piece (Spanish/English mix)
- `~/Documents/writings/Obsidian Vault/site/blog/Optimal auto-compounding on DeFi.md` - DeFi auto-compounding tool
- `~/Documents/writings/Obsidian Vault/site/blog/Vvalue.md` - Portfolio valuation widget

#### Knowledge management
- `~/Documents/writings/blog/blog/SKM.md` - Self Knowledge Management protocol (related to self.fm / shapes-of-knowledge)
- `~/Documents/writings/self/CATEGORIES.md` - Knowledge categories taxonomy

#### self.fm design docs
- `~/Downloads/three-spaces-concept.md` - Three spaces (my/our/world) design
- `~/Downloads/platform-money-flows.md` - Monetization model
- `~/Downloads/consensus-editing-system.md` - Community editing system

#### Forma - contract system (imported as folder, not on GitHub yet)
- `~/Developer/_pattern/README.md` - Genesis writeup and manifesto (canonical source)
- NOTE: naming collision with `~/Developer/apple/forma` (iOS LiDAR app, separate project)

#### UFS project
- `~/ufs/design.md` - Universal File System technical spec
- `~/ufs/self.md` - UFS project overview

## TODO

- Recommendations (`getRecommendations` in `lib/content.ts`) score only folder, tags and type, so they miss connections by meaning. Test case: `ai-as-an-api` should rank `ai-feelings-in-practice` first (both about a model's "feelings"), but every `ai`-tagged Page outranks it because of the same-type bonus. Fix: embeddings (one model call per piece at build, vectors cached in the repo), cosine over them, tags as a minor bonus, no type bonus. A piece's text should include the notes it embeds, and what it embeds or is embedded by is already on screen, so never recommend it. TF-IDF was tried (2026-10-06) and rejected: the note only reached #6 because the link is one shared word, and short quotes (Rumi above all) matched on single words and flooded every list. Judge by listing the top 6 for every piece, not just the test case.
- Clean up stale duplicates at source locations after confirming site versions are canonical

@AGENTS.md
