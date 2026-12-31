// SIGN IN WITH TELEGRAM, for better-auth, through Telegram's OpenID Connect
// (oauth.telegram.org: the authorization code flow with PKCE, an ID token signed with
// keys Telegram publishes). A standard provider: no widget script on the page, no
// popup, no bot token on the server, nothing verified by hand. It is one entry of
// better-auth's `genericOAuth`, and the page signs in with the same call as GitHub.
//
//   // the server
//   import { genericOAuth } from "better-auth/plugins"
//   export const auth = betterAuth({
//     plugins: [genericOAuth({ config: [telegramLogin({
//       clientId: process.env.TELEGRAM_CLIENT_ID,
//       clientSecret: process.env.TELEGRAM_CLIENT_SECRET,
//       emailDomain: "users.example.com",
//     })] })],
//   })
//
//   // the page
//   authClient.signIn.social({ provider: "telegram", callbackURL: "/account" })
//
// SETTING IT UP, once per site, in @BotFather: the bot that stands for the site, Bot
// Settings, Login Widget. It shows the client id (the bot's id) and the client secret,
// and takes the allowed URLs: the site's origin and its redirect URI,
// `<origin>/api/auth/callback/telegram`. Telegram answers a login only at a URL it has
// on file, so a preview deployment cannot complete one.
//
// WHAT TELEGRAM SAYS OF A PERSON: a stable id (`sub`), a name, a picture, and a
// username when they have one. No email, ever, so the user better-auth keeps gets one
// made from the id under a domain of yours that receives no mail (`emailDomain`): the
// same person is the same user at every sign-in, and nothing is sent to it. A username
// can be changed and taken by someone else: identify a person by `sub`, never by it.
//
// This replaces the Login Widget (telegram-widget.js, `Telegram.Login.auth`, a hash
// checked against the bot token), which Telegram keeps only as an archive.

import type {
  GenericOAuthConfig,
  GenericOAuthUserInfo,
} from "better-auth/plugins";

/** Where Telegram publishes its endpoints and its keys. */
export const TELEGRAM_DISCOVERY =
  "https://oauth.telegram.org/.well-known/openid-configuration";

/** The provider's id: the `provider` a page signs in with, the `providerId` of the
 *  accounts it makes, and the last word of the redirect URI. */
export const TELEGRAM = "telegram";

/** The claims Telegram's ID token carries with the `profile` scope. */
export interface TelegramClaims {
  /** The person, stable: the one thing to know them by. */
  sub: string;
  name?: string;
  /** Their username, without the @; absent when they have none. */
  preferred_username?: string;
  picture?: string;
}

export interface TelegramLoginOptions {
  /** The bot's client id, from @BotFather (Login Widget). */
  clientId: string;
  /** Its client secret, from the same place. */
  clientSecret: string;
  /** A domain of yours that receives no mail, for the address each user is kept
   *  under: `tg-<sub>@<emailDomain>`. */
  emailDomain: string;
  /** The redirect URI Telegram has on file, when it is not better-auth's own
   *  (`<baseURL>/api/auth/callback/telegram`): a site registered under an older path
   *  keeps its registration and redirects that path to the new one. */
  redirectURI?: string;
  /** More of the user's fields from the profile (a `telegramUsername` the site
   *  declared in `user.additionalFields`). */
  fields?: (profile: TelegramClaims) => Record<string, unknown>;
}

/** The address a Telegram person's user is kept under. */
export const telegramEmail = (sub: string, emailDomain: string): string =>
  `tg-${sub}@${emailDomain}`;

/** What an ID token says, read from its middle part. It proves nothing by
 *  itself: better-auth has checked the signature before this is asked. */
export function idTokenClaims(idToken?: string): TelegramClaims | null {
  const part = idToken?.split(".")[1];
  if (!part) return null;
  try {
    const bytes = Uint8Array.from(
      atob(part.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** Telegram, as one entry of `genericOAuth({ config: [...] })`. */
export function telegramLogin({
  clientId,
  clientSecret,
  emailDomain,
  redirectURI,
  fields,
}: TelegramLoginOptions): GenericOAuthConfig {
  if (!clientId || !clientSecret)
    throw new Error(
      "telegramLogin: the client id and secret from @BotFather (Login Widget)",
    );
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(emailDomain))
    throw new Error(`telegramLogin: emailDomain "${emailDomain}" is no domain`);
  return {
    providerId: TELEGRAM,
    clientId,
    clientSecret,
    discoveryUrl: TELEGRAM_DISCOVERY,
    scopes: ["openid", "profile"],
    pkce: true,
    ...(redirectURI && { redirectURI }),
    // Telegram publishes its keys and no user-info endpoint, and its token names
    // no email: the person IS the ID token. better-auth verifies that token
    // against Telegram's keys before asking who it is, and refuses the provider
    // where it cannot; without both it finds neither an email nor an endpoint
    // and answers `unable_to_get_user_info`.
    requireIdTokenVerification: true,
    getUserInfo: async (tokens) => {
      const claims = idTokenClaims(tokens.idToken);
      if (!claims?.sub) return null;
      const sub = String(claims.sub);
      return {
        ...claims,
        id: sub,
        sub,
        email: telegramEmail(sub, emailDomain),
        emailVerified: true,
        name: claims.name ?? claims.preferred_username ?? `tg-${sub}`,
        image: claims.picture,
      };
    },
    mapProfileToUser: (profile: GenericOAuthUserInfo) => {
      const telegram = profile as unknown as TelegramClaims;
      const sub = String(telegram.sub ?? profile.id ?? "");
      if (!sub) throw new Error("telegramLogin: Telegram named no subject");
      return {
        email: telegramEmail(sub, emailDomain),
        // There is no address to verify: the identity is the subject Telegram signed.
        emailVerified: true,
        name: telegram.name ?? telegram.preferred_username ?? `tg-${sub}`,
        image: telegram.picture,
        ...fields?.({ ...telegram, sub }),
      };
    },
  };
}
