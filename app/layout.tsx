import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif, Tinos } from "next/font/google";
import { HideOnScroll } from "@/components/hide-on-scroll";
import { GlassSurface, LiquidGlassFilter } from "@/components/liquid-glass";
import { NavbarBreadcrumb } from "@/components/navbar-breadcrumb";
import { SitePageSensor } from "@/components/page-sensor";
import { ThemeProvider } from "@/components/theme-provider";
import { FocusSource } from "@/components/ui/focus-source";
import { NextImageLoaderProvider } from "@/components/ui/image";
import { LightboxPortraits } from "@/components/ui/lightbox-portraits";
import { Link } from "@/components/ui/link";
import { SITE_URL, socials } from "@/data/site";
import { getAllFolders } from "@/lib/content";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
});

// The quotes' reading serif (`--font-quote`), on the web AND in the OG still
// (lib/fonts/Tinos-Regular.ttf, the same file): Instrument Serif is the heading face
// and illegible at reading size.
const tinos = Tinos({
  variable: "--font-tinos",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: {
    default: "Adrian Galilea",
    template: "%s | Adrian Galilea",
  },
  description: "Adrian Galilea's personal site",
  metadataBase: new URL(SITE_URL),
  openGraph: {
    siteName: "Adrian Galilea",
  },
  // The feed, named on every page, where readers (and e-ID's live activity)
  // look for it.
  alternates: {
    types: {
      "application/rss+xml": [{ url: "/rss.xml", title: "Adrian Galilea" }],
    },
  },
};

const socialLinks = socials.map((s) => ({
  href: s.link,
  label: s.label,
  icon: s.icon,
  external: s.link.startsWith("http"),
}));

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const folderPaths = getAllFolders().map((f) => f.path);

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} ${tinos.variable} flex min-h-screen flex-col antialiased`}
      >
        <ThemeProvider>
          <LiquidGlassFilter />
          {/* Desktop: full-width bar */}
          <HideOnScroll className="hidden sm:block sticky top-0 z-50">
            <GlassSurface as="nav" layer="l0" shadow="sm" distortion>
              <div className="mx-auto flex h-16 w-full max-w-[90rem] items-center px-6 gap-4">
                <NavbarBreadcrumb folderPaths={folderPaths} />
              </div>
            </GlassSurface>
          </HideOnScroll>
          {/* Mobile: floating pill */}
          <HideOnScroll className="sm:hidden sticky top-0 z-50 py-3 px-6">
            <GlassSurface
              as="nav"
              layer="l0"
              shadow="lg"
              distortion
              className="w-full rounded-full px-5 py-2"
            >
              <NavbarBreadcrumb folderPaths={folderPaths} />
            </GlassSurface>
          </HideOnScroll>
          {/* Every picture is resized by Next's optimizer (ui's Image takes its
              loader from here; without one it loads the file whole). Every face
              (ui's avatar-portrait) opens its portrait alone in the lightbox;
              without the opener a face is a link to the image. */}
          <div className="flex-1 pt-4 sm:pt-6">
            <NextImageLoaderProvider>
              <LightboxPortraits>{children}</LightboxPortraits>
            </NextImageLoaderProvider>
          </div>
          <GlassSurface as="footer" layer="l0" distortion>
            <div className="mx-auto flex h-12 max-w-7xl items-center justify-center gap-3 px-6">
              {/* Plain anchors: none of these is a page. A Link prefetches what it
                  points at as a page, so the feed's XML was fetched as RSC by
                  every reader who reached the footer. */}
              {socialLinks.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  {...(l.external
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className="group/social flex h-8 w-8 items-center justify-center rounded-full text-foreground-lowest transition-colors hover:text-accent-pop hover:bg-accent-pop/10"
                  aria-label={l.label}
                >
                  <l.icon className="size-4 [stroke-width:1.5]" />
                </a>
              ))}
              <Link
                href="/privacy"
                className="ml-1 font-mono text-xs text-foreground-lowest transition-colors hover:text-accent-pop"
              >
                privacy
              </Link>
            </div>
          </GlassSurface>
          {/* Bottom fade-out blur mask */}
          <div className="fade-out-mask fixed bottom-0 right-0 w-full h-24 z-10 pointer-events-none backdrop-blur-sm" />
        </ThemeProvider>
        {/* The focus ring answers the keyboard only (ui/focus-source). */}
        <FocusSource />
        {/* The pages read, as visits (components/page-sensor, lib/visits). */}
        <SitePageSensor
          build={process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7)}
        />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
