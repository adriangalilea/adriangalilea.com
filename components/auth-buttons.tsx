"use client";

import { Send } from "lucide-react";
import { GithubMark } from "@/components/github-mark";
import { GlassPill } from "@/components/liquid-glass";
import { authClient } from "@/lib/auth-client";

export function GitHubButton() {
  return (
    <GlassPill
      as="button"
      variant="full"
      icon={GithubMark}
      label="GitHub"
      onClick={() => authClient.signIn.social({ provider: "github" })}
    />
  );
}

export function TelegramButton() {
  return (
    <GlassPill
      as="button"
      variant="full"
      icon={Send}
      label="Telegram"
      onClick={() =>
        authClient.signIn.social({
          provider: "telegram",
          // Back to the piece being read, as the popup it replaces left you.
          callbackURL: window.location.pathname,
        })
      }
    />
  );
}

export function SignInButtons() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <GitHubButton />
      <TelegramButton />
    </div>
  );
}

export function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => authClient.signOut().then(() => window.location.reload())}
      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
    >
      Sign out
    </button>
  );
}
