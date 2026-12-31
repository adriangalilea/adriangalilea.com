import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth } from "better-auth/plugins";
import { db } from "./db";
import { env } from "./env";
import * as schema from "./schema";
import { telegramLogin } from "./telegram-login";

// Who is commenting: GitHub, or Telegram through its OpenID Connect
// (lib/telegram-login.ts, from the @ag registry). Telegram answers a login only at
// an address its bot has on file: this site's origin and
// <origin>/api/auth/callback/telegram, set in @BotFather.

/** The address each Telegram person's user is kept under: Telegram gives no
 *  email, and no mail is sent to this one. */
const TELEGRAM_EMAIL_DOMAIN = "telegram.adriangalilea.com";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  user: {
    additionalFields: {
      // Set by the provider, never by the person.
      telegramUsername: { type: "string", required: false, input: false },
    },
  },
  socialProviders: {
    github: {
      clientId: env("GITHUB_CLIENT_ID"),
      clientSecret: env("GITHUB_CLIENT_SECRET"),
    },
  },
  plugins: [
    genericOAuth({
      config: [
        telegramLogin({
          clientId: env("TELEGRAM_CLIENT_ID"),
          clientSecret: env("TELEGRAM_CLIENT_SECRET"),
          emailDomain: TELEGRAM_EMAIL_DOMAIN,
          fields: (profile) => ({
            telegramUsername: profile.preferred_username,
          }),
        }),
      ],
    }),
    nextCookies(),
  ],
});
