"use client";

// A CLIENT COMPONENT, because it hands the lightbox a `render` element. An element
// created in a server component and passed as a prop across the boundary arrives without
// its props during prerender (`element.props` is undefined and the trigger's own assert
// throws), so the element has to be made on the same side as the trigger that clones it.
//
// A FACE WORTH A CLOSER LOOK: the avatar (the same look, `avatarLook`), and a press opens
// the full portrait ALONE, with the person's name as the caption (the lightbox's
// figcaption fallback would read a quote's whole attribution).
//
// THE OPENER IS THE PAGE'S. The viewer (the lightbox, a paid item) is never imported
// here: a page that has it says so once, `<PortraitOpener load={…}>` above its faces,
// handing a loader of `LightboxSolo` (its own provider, so three faces on a page are
// three viewers, never a set with a strip and arrows). Its code loads only once a face
// is on the page, after the page is live, the plain face standing in until it has.
// Under no opener a face is a link to the original. A face that never opens is
// `avatar`, which installs nothing else.
//
// NO SUSPENSE AROUND THE TRIGGER. A lazy component rendered in the page leaves a
// Suspense boundary dehydrated until its code arrives, and every change from above
// (a feed placing its cards, a count arriving) asks React to hydrate each such
// boundary at once: a feed of forty faces resized while loading hit React's limit of
// nested updates. The server draws the plain face; the trigger takes its place once
// the code is here.

import * as React from "react";
import {
  AvatarImage,
  type AvatarProps,
  avatarLook,
} from "@/components/ui/avatar";

/** What a face asks of a viewer: the shape of the lightbox's `LightboxSolo`, which
 *  satisfies it as it is. */
export type PortraitOpenerComponent = React.ComponentType<{
  entry: {
    id: string;
    media: {
      kind: "image";
      source: { src: string; full: string; width: number; height: number };
      alt: string;
    };
    caption?: React.ReactNode;
  };
  label: string;
  render: React.ReactElement;
  children: React.ReactNode;
}>;

type Load = () => Promise<PortraitOpenerComponent>;
const OpenerContext = React.createContext<Load | null>(null);

/** The page's viewer for every face under it: `load` resolves the opener, called once
 *  a face is on the page (`() => import("@/components/ui/lightbox").then((m) =>
 *  m.LightboxSolo)`), and once per loader whatever the number of faces. */
export function PortraitOpener({
  load,
  children,
}: {
  load: Load;
  children: React.ReactNode;
}) {
  const once = React.useMemo(() => {
    let loading: Promise<PortraitOpenerComponent> | null = null;
    return () => {
      loading ??= load();
      return loading;
    };
  }, [load]);
  return <OpenerContext value={once}>{children}</OpenerContext>;
}

export interface AvatarPortraitProps extends AvatarProps {
  /** The rendition the page paints: a portrait that opens has a picture. */
  src: string;
  /** The original, worth opening: the avatar opens it, alone. */
  full: { src: string; width: number; height: number };
}

export function AvatarPortrait({
  src,
  alt,
  full,
  ...look
}: AvatarPortraitProps) {
  const { className, style } = avatarLook({
    ...look,
    className: `cursor-zoom-in ${look.className ?? ""}`,
  });
  const load = React.use(OpenerContext);
  const [Opener, setOpener] = React.useState<PortraitOpenerComponent | null>(
    null,
  );
  React.useEffect(() => {
    if (!load) return;
    let live = true;
    void load().then((loaded) => {
      if (live) setOpener(() => loaded);
    });
    return () => {
      live = false;
    };
  }, [load]);
  // No viewer on this page: the face is the way to the original.
  if (!load)
    return (
      <a
        data-slot="avatar"
        href={full.src}
        target="_blank"
        rel="noreferrer"
        className={className}
        style={style}
        aria-label={alt}
      >
        <AvatarImage src={src} alt="" />
      </a>
    );
  if (!Opener)
    return (
      <span data-slot="avatar" className={className} style={style}>
        <AvatarImage src={src} alt={alt} />
      </span>
    );
  const entry: React.ComponentProps<PortraitOpenerComponent>["entry"] = {
    id: `avatar:${full.src}`,
    media: {
      kind: "image",
      source: { src, full: full.src, width: full.width, height: full.height },
      alt,
    },
    caption: alt,
  };
  return (
    <Opener
      entry={entry}
      label="portrait"
      render={
        <a
          data-slot="avatar"
          href={full.src}
          className={className}
          style={style}
          aria-label={alt}
        />
      }
    >
      {/* Decorative inside the trigger: the trigger carries the name. */}
      <AvatarImage src={src} alt="" />
    </Opener>
  );
}
