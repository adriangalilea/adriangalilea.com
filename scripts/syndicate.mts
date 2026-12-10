// `pnpm syndicate`: every piece of mine published since the book's `since` goes out
// where it has not gone yet, oldest first, and each post's address is written to
// `data/syndication.json`. Two places: X, and the Telegram channel. A quote is someone
// else's words and is never posted. `pnpm syndicate --dry-run` only shows what would
// go out.
//
// The posting is not done here. It is `x post` and `tgbot post`, two command-line tools
// of mine that live outside this repo: each holds its own session, checks the text, and
// asks me before anything is posted. This script holds no key and reads none.
//
// On X a note goes out whole, as its own text, and a page as its title and its address.
// On Telegram each also carries the piece's address on this site.

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_URL } from "@/data/site";
import { getAuthorForContent, isPage, listed } from "@/lib/content";
import {
  type Place,
  type Posted,
  readSyndication,
  SYNDICATION_FILE,
} from "@/lib/syndication";

/** Where a post says it comes from: each tool can be told to trust this origin for a while. */
const ORIGIN = "site:adriangalilea.com";
const CHANNEL = "@jardindigital";

const dry = process.argv.includes("--dry-run");
const unknown = process.argv.slice(2).filter((a) => a !== "--dry-run");
if (unknown.length > 0)
  throw new Error(`syndicate: takes only --dry-run, not ${unknown.join(" ")}`);

type Made = { id: string; url: string };
type WouldX = { text: string; weighted: number; cost: { says: string } };

/** One run of a posting tool, the text on its standard input; what it prints as JSON.
 *  Its own words (an estimated cost, a refusal) go straight to the terminal. */
function run<T>(tool: string, args: string[], text: string): T {
  const ran = spawnSync(tool, [...args, "-"], {
    input: text,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "inherit"],
  });
  if (ran.error)
    throw new Error(
      `syndicate: could not run \`${tool}\`: ${ran.error.message}`,
    );
  if (ran.status !== 0)
    throw new Error(
      `syndicate: \`${tool} ${args[0]}\` ended with ${ran.status}: ${ran.stdout.trim()}`,
    );
  return JSON.parse(ran.stdout) as T;
}

/** A picture alone on its line, as a body holds it once its path is the site's:
 *  `![what it shows](/slug/file.png)`. */
const PICTURE = /^!\[([^\]]*)\]\((\/[^)\s]+)\)[ \t]*$/gm;

/** A note's words and its one picture, apart: a post carries a picture as an
 *  attachment, never in its text. The picture's file is the one in `content/`,
 *  and its description is the Markdown's. */
function noteParts(
  body: string,
  slug: string,
): { words: string; picture?: { file: string; alt: string } } {
  const pictures = [...body.matchAll(PICTURE)];
  if (pictures.length > 1)
    throw new Error(
      `syndicate: ${slug} holds ${pictures.length} pictures and a post takes one from here`,
    );
  const [picture] = pictures;
  if (!picture) return { words: body };
  const [, alt, path] = picture;
  if (!alt)
    throw new Error(
      `syndicate: the picture in ${slug} says nothing of what it shows: ![what it shows](…)`,
    );
  return {
    words: body.replace(PICTURE, "").trim(),
    picture: { file: join("content", path), alt },
  };
}

const book = readSyndication();
const day = (d: Date) => new Date(d).toISOString().slice(0, 10);
const PLACES: Place[] = ["x", "telegram"];
const due = listed()
  .filter((c) => getAuthorForContent(c) === null)
  .filter((c) => day(c.publishedAt) >= book.since)
  .filter((c) => PLACES.some((p) => !book.pieces[c.slug.join("/")]?.[p]))
  .reverse();

let went = 0;
for (const c of due) {
  const slug = c.slug.join("/");
  const address = `${SITE_URL}${c.path}`;
  const kept = (place: Place, made: Made) => {
    const posted: Posted = {
      id: made.id,
      url: made.url,
      at: new Date().toISOString(),
    };
    book.pieces[slug] = { ...book.pieces[slug], [place]: posted };
    // Written after each post, so a later one failing loses no address already made.
    writeFileSync(SYNDICATION_FILE, `${JSON.stringify(book, null, 2)}\n`);
    console.log(`  ${place}: ${made.url}`);
    went++;
  };
  console.log(`\n${slug} (${c.type}, published ${day(c.publishedAt)})`);

  // What X takes: a page as its title and address, a note as its Markdown, which `x`
  // makes into plain text (its links may be relative to the site).
  const title = isPage(c) ? c.title : null;
  const note = title === null ? noteParts(c.content, slug) : null;
  const forX = note ? note.words : `${title}\n\n${address}`;
  const xFlags = [
    "post",
    "--json",
    "--origin",
    ORIGIN,
    ...(note ? ["--markdown", "--base", SITE_URL] : []),
    ...(note?.picture
      ? ["--media", note.picture.file, "--alt", note.picture.alt]
      : []),
  ];
  // A dry run of `x` asks nobody and costs nothing, and its answer is the text as plain
  // words: the same words Telegram gets, so the two never differ.
  const would = run<WouldX>("x", [...xFlags, "--dry-run"], forX);

  if (!book.pieces[slug]?.x) {
    if (dry)
      console.log(
        `  x: ${would.weighted} of 280 as X counts it, estimated ${would.cost.says}\n${would.text.replace(/^/gm, "     ")}`,
      );
    else kept("x", run<Made>("x", xFlags, forX));
  }

  if (!book.pieces[slug]?.telegram) {
    const forTelegram = note ? `${would.text}\n\n${address}` : forX;
    const tgFlags = [
      "post",
      CHANNEL,
      "--json",
      "--origin",
      ORIGIN,
      ...(note?.picture ? ["--photo", note.picture.file] : []),
    ];
    if (dry) {
      run<unknown>("tgbot", [...tgFlags, "--dry-run"], forTelegram);
      console.log(
        `  telegram: to ${CHANNEL}${note?.picture ? ", with its picture" : ""}\n${forTelegram.replace(/^/gm, "     ")}`,
      );
    } else kept("telegram", run<Made>("tgbot", tgFlags, forTelegram));
  }
}

console.log(
  due.length === 0
    ? `syndicate: nothing is due since ${book.since}`
    : dry
      ? `\nsyndicate: ${due.length} piece(s) would go out. A dry run: nobody was asked, nothing was posted.`
      : `\nsyndicate: ${went} posted. Commit data/syndication.json.`,
);
