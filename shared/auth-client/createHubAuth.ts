import "server-only";

import { type NextRequest, NextResponse } from "next/server";
import { nextCookies, toNextJsHandler } from "better-auth/next-js";
import type { HubAuth } from "./HubAuth";
import type { HubAuthOptions } from "./HubAuthOptions";
import type { HubUser } from "./HubUser";
import { applySetCookies } from "./forwardCookies";
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";
import { getCallbackPath } from "./callbackPath";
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
 * The app's route that ends a session the backend no longer accepts. Each app exports `sessionExpired` there.
 */
const sessionExpiredPath = "/session-expired";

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
 * Configures Better Auth for one app: the hub as its OpenID Connect provider, and stateless sessions in encrypted
 * cookies.
 */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- Better Auth's type depends on its plugins, and only inference names it.
const buildAuth = function (options: HubAuthOptions) {
  const appUrl = new URL(options.appUrl);
  return betterAuth({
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
    /*
     * Cookies are kept apart by host but not by port, so locally, where every app is on localhost, each app names its
     * own. Otherwise signing in to one app would replace another's session.
     */
    advanced: { cookiePrefix: options.appId },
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
};

/**
 * Creates the hub sign-in for one app: the route handlers, the proxy that signs users in and keeps their access token
 * fresh, and the server functions that read the user and the token. The options are read, and Better Auth set up, on
 * first use: an app's settings exist only when it runs, not while it is built.
 */
const createHubAuth = function (getOptions: () => HubAuthOptions): HubAuth {
  let configured: {
    readonly options: HubAuthOptions;
    readonly auth: ReturnType<typeof buildAuth>;
  } | null = null;
  const current = function (): NonNullable<typeof configured> {
    if (configured === null) {
      const options = getOptions();
      configured = { options, auth: buildAuth(options) };
    }
    return configured;
  };

  /**
   * Returns the hub's end-session endpoint, read once from its discovery document.
   */
  let endSessionEndpoint: Promise<string> | null = null;
  const getEndSessionEndpoint = async function (): Promise<string> {
    endSessionEndpoint ??= (async (): Promise<string> => {
      const response = await fetch(
        new URL(".well-known/openid-configuration", current().options.hubUrl),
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
    const { headers, response } = await current().auth.api.signInSocial({
      body: {
        provider: providerId,
        callbackURL: `${request.nextUrl.pathname}${request.nextUrl.search}`,
        errorCallbackURL: current().options.accessDeniedPath,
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
      request.nextUrl.pathname === current().options.accessDeniedPath ||
      isServerAction(request);
    const session = await current().auth.api.getSession({
      headers: request.headers,
    });
    if (session === null) {
      return isPublic ? NextResponse.next() : startSignIn(request, []);
    }

    let setCookies: string[] = [];
    try {
      const token = await current().auth.api.getAccessToken({
        body: { useAccountCookie: true },
        headers: request.headers,
      });
      if (shouldRefreshAccessToken(token.accessTokenExpiresAt, new Date())) {
        const refreshed = await current().auth.api.refreshToken({
          body: { useAccountCookie: true },
          headers: request.headers,
          returnHeaders: true,
        });
        setCookies = refreshed.headers.getSetCookie();
      }
    } catch {
      const signedOut = await current().auth.api.signOut({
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
      const token = await current().auth.api.getAccessToken({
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
    const session = await current().auth.api.getSession({
      headers: await requestHeaders(),
    });
    return session === null
      ? null
      : { name: session.user.name, email: session.user.email };
  };

  /**
   * Sends the user to sign in again, returning afterwards to the page they were on, when the backend no longer accepts
   * their token. Pages can't clear the session cookies, so this redirects to the app's session-expired route, which
   * does. The proxy records the requested page, which for a server action is the page it was called from.
   */
  const redirectToSignIn = async function (): Promise<never> {
    const callbackUrl = getCallbackPath(
      (await requestHeaders()).get(currentPathHeader),
      current().options.appUrl,
    );
    redirect(
      `${sessionExpiredPath}?callbackUrl=${encodeURIComponent(callbackUrl)}`,
    );
  };

  /**
   * Ends the app's session without signing out of the hub, then returns to the page the user was on. That page starts
   * sign-in again, which the hub completes without asking while its own session lasts.
   */
  const sessionExpired = async function (
    request: NextRequest,
  ): Promise<NextResponse> {
    const callbackUrl = getCallbackPath(
      request.nextUrl.searchParams.get("callbackUrl"),
      current().options.appUrl,
    );
    await current().auth.api.signOut({ headers: request.headers });
    /*
     * The location stays relative because behind the reverse proxy the request URL carries the internal address of
     * this server, which the browser cannot reach.
     */
    const response = new NextResponse(null, {
      status: 307,
      headers: { Location: callbackUrl },
    });
    return response;
  };

  /**
   * Signs the user out of the app and then of the hub, which signs them out of every app. For a server action.
   */
  const signOut = async function (): Promise<never> {
    const headers = await requestHeaders();
    const idToken = await current()
      .auth.api.getAccessToken({ body: { useAccountCookie: true }, headers })
      .then((token) => token.idToken)
      // Without a token, the hub asks the user to confirm signing out instead.
      .catch(() => undefined);
    await current().auth.api.signOut({ headers });
    const url = new URL(await getEndSessionEndpoint());
    url.searchParams.set("client_id", current().options.appId);
    url.searchParams.set(
      "post_logout_redirect_uri",
      new URL(current().options.appUrl).toString(),
    );
    if (typeof idToken === "string") {
      url.searchParams.set("id_token_hint", idToken);
    }
    redirect(url.toString());
  };

  return {
    handlers: toNextJsHandler(async (request: Request): Promise<Response> =>
      current().auth.handler(request),
    ),
    proxy,
    getAccessToken,
    getUser,
    redirectToSignIn,
    sessionExpired,
    signOut,
  };
};

export default createHubAuth;
