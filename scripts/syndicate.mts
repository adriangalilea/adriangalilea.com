// `pnpm syndicate`: every piece of mine published since the book's `since`, and not
// posted yet, goes out as a post on X, oldest first, and its address is written to
// `data/syndication.json`. A quote is someone else's words and is never posted.
// `pnpm syndicate --dry-run` only shows what would go out.
//
// The posting is not done here. It is `x post`, a command-line tool of mine for X that
// lives outside this repo: it holds the session, checks the text as X counts it, and
// asks me before anything is posted. This script holds no key and reads none.
//
// A note goes out whole, as its own text. A page goes out as its title and its address.

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_URL } from "@/data/site";
import { getAuthorForContent, isPage, listed } from "@/lib/content";
import {
  type Posted,
  readSyndication,
  SYNDICATION_FILE,
} from "@/lib/syndication";

/** Where a post says it comes from: `x` can be told to trust this origin for a while. */
const ORIGIN = "site:adriangalilea.com";

const dry = process.argv.includes("--dry-run");
const unknown = process.argv.slice(2).filter((a) => a !== "--dry-run");
if (unknown.length > 0)
  throw new Error(`syndicate: takes only --dry-run, not ${unknown.join(" ")}`);

type Out = { id: string; url: string; text: string };
type DryOut = {
  dryRun: true;
  text: string;
  weighted: number;
  cost: { says: string };
};

/** One `x post`, the text on its standard input; what it prints as JSON. Its own
 *  words (the estimated cost, a refusal) go straight to the terminal. */
function post<T>(text: string, flags: string[]): T {
  const run = spawnSync(
    "x",
    ["post", "--json", "--origin", ORIGIN, ...flags, "-"],
    { input: text, encoding: "utf8", stdio: ["pipe", "pipe", "inherit"] },
  );
  if (run.error)
    throw new Error(`syndicate: could not run \`x\`: ${run.error.message}`);
  if (run.status !== 0)
    throw new Error(
      `syndicate: \`x post\` ended with ${run.status}: ${run.stdout.trim()}`,
    );
  return JSON.parse(run.stdout) as T;
}

const book = readSyndication();
const day = (d: Date) => new Date(d).toISOString().slice(0, 10);
const due = listed()
  .filter((c) => getAuthorForContent(c) === null)
  .filter((c) => day(c.publishedAt) >= book.since)
  .filter((c) => !book.pieces[c.slug.join("/")]?.x)
  .reverse();

/** A picture alone on its line, as a body holds it once its path is the site's:
 *  `![what it shows](/slug/file.png)`. */
const PICTURE = /^!\[([^\]]*)\]\((\/[^)\s]+)\)[ \t]*$/gm;

/** A note's words and its one picture, apart: a post carries a picture as an
 *  attachment, never in its text. The picture's file is the one in `content/`,
 *  and its description is the Markdown's. */
function noteParts(body: string, slug: string): [string, string[]] {
  const pictures = [...body.matchAll(PICTURE)];
  if (pictures.length > 1)
    throw new Error(
      `syndicate: ${slug} holds ${pictures.length} pictures and a post takes one from here`,
    );
  const flags = ["--markdown", "--base", SITE_URL];
  const [picture] = pictures;
  if (!picture) return [body, flags];
  const [, alt, path] = picture;
  if (!alt)
    throw new Error(
      `syndicate: the picture in ${slug} says nothing of what it shows: ![what it shows](…)`,
    );
  return [
    body.replace(PICTURE, "").trim(),
    [...flags, "--media", join("content", path), "--alt", alt],
  ];
}

for (const c of due) {
  const slug = c.slug.join("/");
  // A note's body is Markdown, and its links may be relative to the site.
  const [text, flags] = isPage(c)
    ? [`${c.title}\n\n${SITE_URL}${c.path}`, []]
    : noteParts(c.content, slug);
  console.log(`\n${slug} (${c.type}, published ${day(c.publishedAt)})`);
  if (dry) {
    const would = post<DryOut>(text, [...flags, "--dry-run"]);
    console.log(would.text.replace(/^/gm, "  "));
    console.log(
      `  ${would.weighted} of 280 as X counts it, estimated ${would.cost.says}`,
    );
    continue;
  }
  const made = post<Out>(text, flags);
  const posted: Posted = {
    id: made.id,
    url: made.url,
    at: new Date().toISOString(),
  };
  book.pieces[slug] = { ...book.pieces[slug], x: posted };
  // Written after each post, so a later one failing loses no address already made.
  writeFileSync(SYNDICATION_FILE, `${JSON.stringify(book, null, 2)}\n`);
  console.log(`  ${made.url}`);
}

console.log(
  due.length === 0
    ? `syndicate: nothing is due since ${book.since}`
    : dry
      ? `\nsyndicate: ${due.length} would go out. A dry run: nobody was asked, nothing was posted.`
      : `\nsyndicate: ${due.length} posted. Commit data/syndication.json.`,
);
