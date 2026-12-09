// ONE PLAYHEAD PER VIDEO, WHOEVER PLAYS IT. A page can draw one video in two places
// (a post's inline player and a viewer opened over it): two elements, one video the
// person is watching. Each `Video` given the same `playhead` key writes where it is as
// it plays; the next to show the key starts there, playing if it was playing; and the
// one that leaves hands the video back, so those still drawn take it up where it was
// left. Framework-free; ui/video is its one reader and writer.

export interface Head {
  /** where it was, ms */
  ms: number;
  playing: boolean;
}

type HandBack = { from: symbol; head: Head };

const heads = new Map<string, Head>();
const listeners = new Map<string, Set<(back: HandBack) => void>>();

/** Where the video under `key` was, if anyone played it. */
export const headOf = (key: string): Head | undefined => heads.get(key);

/** Where it is now. */
export function writeHead(key: string, head: Head) {
  heads.set(key, head);
}

/** It reached its end: it starts over, nothing to pick up. */
export function clearHead(key: string) {
  heads.delete(key);
}

/** One player of `key` leaving: the others take the video up where it was. */
export function handBack(key: string, from: symbol) {
  const head = heads.get(key);
  if (!head) return;
  for (const l of listeners.get(key) ?? []) l({ from, head });
}

/** Heard by a player of `key` when another hands it back; the player's own token
 *  tells its own hand-back apart. */
export function onHandBack(
  key: string,
  listener: (back: HandBack) => void,
): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(key);
  };
}
