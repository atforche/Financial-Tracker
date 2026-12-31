import "server-only";

import { type NextRequest, NextResponse } from "next/server";
import { nextCookies, toNextJsHandler } from "better-auth/next-js";
import type { HubAuth } from "./HubAuth";
import type { HubAuthOptions } from "./HubAuthOptions";
import type { HubUser } from "./HubUser";
import { applySetCookies } from "./forwardCookies";
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";
import { redirect } from "next/navigation";
import { headers as requestHeaders } from "next/headers";
import { shouldRefreshAccessToken } from "./refreshTiming";

/**
 * The provider id of the hub inside Better Auth.
 */
const providerId = "hub";

/**
 * The path, below the app's URL, where the hub returns after sign-in. The hub registers this path for every app.
 */
const callbackPath = "api/auth/callback/hub";

/**
 * Request header that carries the path and query of the page being requested, since pages cannot read their own URL.
 */
const currentPathHeader = "x-current-path";

/**
 * Longest a session lasts after sign-in. The hub refuses refreshes after the same time.
 */
const maximumSessionLengthSeconds = 7 * 24 * 60 * 60;

/**
 * Returns whether a request is a server action. A redirect reaches a server action as an unreadable result rather
 * than a navigation, so the proxy lets them through; they cannot reach a backend without a token.
 */
const isServerAction = function (request: NextRequest): boolean {
  return request.method === "POST" && request.headers.has("next-action");
};

/**
 * Creates the hub sign-in for one app: the route handlers, the proxy that signs users in and keeps their access token
 * fresh, and the server functions that read the user and the token.
 */
const createHubAuth = function (options: HubAuthOptions): HubAuth {
  const appUrl = new URL(options.appUrl);
  const auth = betterAuth({
    baseURL: appUrl.origin,
    secret: options.secret,
    session: {
      expiresIn: maximumSessionLengthSeconds,
      cookieCache: {
        enabled: true,
        maxAge: maximumSessionLengthSeconds,
        strategy: "jwe",
        refreshCache: true,
      },
    },
    account: { storeStateStrategy: "cookie", storeAccountCookie: true },
    plugins: [
      genericOAuth({
        config: [
          {
            providerId,
            clientId: options.appId,
            clientSecret: options.clientSecret,
            discoveryUrl: new URL(
              ".well-known/openid-configuration",
              options.hubUrl,
            ).toString(),
            scopes: [
              "openid",
              "profile",
              "email",
              "offline_access",
              options.appId,
            ],
            pkce: true,
            redirectURI: new URL(callbackPath, appUrl).toString(),
          },
        ],
      }),
      nextCookies(),
    ],
  });

  /**
   * Returns the hub's end-session endpoint, read once from its discovery document.
   */
  let endSessionEndpoint: Promise<string> | null = null;
  const getEndSessionEndpoint = async function (): Promise<string> {
    endSessionEndpoint ??= (async (): Promise<string> => {
      const response = await fetch(
        new URL(".well-known/openid-configuration", options.hubUrl),
      );
      const document: unknown = await response.json();
      const endpoint: unknown =
        typeof document === "object" && document !== null
          ? Reflect.get(document, "end_session_endpoint")
          : null;
      if (typeof endpoint !== "string") {
        throw new Error("The hub publishes no end-session endpoint.");
      }
      return endpoint;
    })();
    return endSessionEndpoint;
  };

  /**
   * Returns a redirect to the hub's sign-in, returning afterwards to the page that was requested.
   */
  const startSignIn = async function (
    request: NextRequest,
    clearedCookies: readonly string[],
  ): Promise<NextResponse> {
    const { headers, response } = await auth.api.signInSocial({
      body: {
        provider: providerId,
        callbackURL: `${request.nextUrl.pathname}${request.nextUrl.search}`,
        errorCallbackURL: options.accessDeniedPath,
      },
      returnHeaders: true,
    });
    if (typeof response.url !== "string") {
      throw new Error("Better Auth returned no sign-in URL for the hub.");
    }
    const redirectResponse = NextResponse.redirect(response.url);
    for (const cookie of [...clearedCookies, ...headers.getSetCookie()]) {
      redirectResponse.headers.append("Set-Cookie", cookie);
    }
    return redirectResponse;
  };

  /**
   * Signs in a request without a session, refreshes an access token that is about to expire, and passes the page's
   * path on to the page. A session whose refresh the hub refuses has ended, so it is cleared and sign-in starts again.
   */
  const proxy = async function (request: NextRequest): Promise<NextResponse> {
    const isPublic =
      request.nextUrl.pathname === options.accessDeniedPath ||
      isServerAction(request);
    const session = await auth.api.getSession({ headers: request.headers });
    if (session === null) {
      return isPublic ? NextResponse.next() : startSignIn(request, []);
    }

    let setCookies: string[] = [];
    try {
      const token = await auth.api.getAccessToken({
        body: { useAccountCookie: true },
        headers: request.headers,
      });
      if (shouldRefreshAccessToken(token.accessTokenExpiresAt, new Date())) {
        const refreshed = await auth.api.refreshToken({
          body: { useAccountCookie: true },
          headers: request.headers,
          returnHeaders: true,
        });
        setCookies = refreshed.headers.getSetCookie();
      }
    } catch {
      const signedOut = await auth.api.signOut({
        headers: request.headers,
        returnHeaders: true,
      });
      return isPublic
        ? NextResponse.next()
        : startSignIn(request, signedOut.headers.getSetCookie());
    }

    const forwarded = new Headers(request.headers);
    forwarded.set(
      currentPathHeader,
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    forwarded.set(
      "cookie",
      applySetCookies(request.headers.get("cookie"), setCookies),
    );
    const response = NextResponse.next({ request: { headers: forwarded } });
    for (const cookie of setCookies) {
      response.headers.append("Set-Cookie", cookie);
    }
    return response;
  };

  /**
   * Returns the access token for calling the app's backend, or null without a session. The proxy has already
   * refreshed it, so it stays valid for the rest of the request.
   */
  const getAccessToken = async function (): Promise<string | null> {
    try {
      const token = await auth.api.getAccessToken({
        body: { useAccountCookie: true },
        headers: await requestHeaders(),
      });
      return token.accessToken;
    } catch {
      return null;
    }
  };

  /**
   * Returns the signed-in user, or null without a session.
   */
  const getUser = async function (): Promise<HubUser | null> {
    const session = await auth.api.getSession({
      headers: await requestHeaders(),
    });
    return session === null
      ? null
      : { name: session.user.name, email: session.user.email };
  };

  /**
   * Signs the user out of the app and then of the hub, which signs them out of every app. For a server action.
   */
  const signOut = async function (): Promise<never> {
    const headers = await requestHeaders();
    const idToken = await auth.api
      .getAccessToken({ body: { useAccountCookie: true }, headers })
      .then((token) => token.idToken)
      // Without a token, the hub asks the user to confirm signing out instead.
      .catch(() => undefined);
    await auth.api.signOut({ headers });
    const url = new URL(await getEndSessionEndpoint());
    url.searchParams.set("client_id", options.appId);
    url.searchParams.set("post_logout_redirect_uri", appUrl.toString());
    if (typeof idToken === "string") {
      url.searchParams.set("id_token_hint", idToken);
    }
    redirect(url.toString());
  };

  return {
    handlers: toNextJsHandler(auth),
    proxy,
    getAccessToken,
    getUser,
    signOut,
  };
};

export { currentPathHeader };
export default createHubAuth;
