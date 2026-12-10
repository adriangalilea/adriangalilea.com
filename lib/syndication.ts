// Where a piece was also posted. `data/syndication.json` is the book, committed:
// `pnpm syndicate` (scripts/syndicate.mts) posts what is due and writes the post's
// address here; the build only reads it, to link a piece to its post. A piece
// published before `since` is never posted, so the pieces that predate the book
// do not all go out at once.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Posted = { id: string; url: string; at: string };
/** Where a piece goes: X, and the Telegram channel. */
export type Place = "x" | "telegram";
export type Syndication = {
  /** The first day (YYYY-MM-DD) whose pieces are posted. */
  since: string;
  /** By slug (`tom-sachs`, `forma/genesis`), then by where it went. */
  pieces: Record<string, Partial<Record<Place, Posted>>>;
};

export const SYNDICATION_FILE = join(process.cwd(), "data/syndication.json");

export function readSyndication(): Syndication {
  return JSON.parse(readFileSync(SYNDICATION_FILE, "utf8")) as Syndication;
}

let book: Syndication | null = null;

/** Where a piece went, or nothing when it went nowhere. */
export function syndicated(slug: string[]): Partial<Record<Place, Posted>> {
  book ??= readSyndication();
  return book.pieces[slug.join("/")] ?? {};
}
