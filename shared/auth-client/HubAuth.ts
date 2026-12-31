import type { NextRequest, NextResponse } from "next/server";
import type { HubUser } from "./HubUser";
import type { toNextJsHandler } from "better-auth/next-js";

/**
 * An app's sign-in through the hub, as `createHubAuth` returns it.
 */
interface HubAuth {
  /**
   * The route handlers for the app's `app/api/auth/[...all]/route.ts`.
   */
  readonly handlers: ReturnType<typeof toNextJsHandler>;

  /**
   * The app's Next.js proxy, which signs users in and refreshes their access token.
   */
  readonly proxy: (request: NextRequest) => Promise<NextResponse>;

  /**
   * Returns the access token for calling the app's backend, or null without a session.
   */
  readonly getAccessToken: () => Promise<string | null>;

  /**
   * Returns the signed-in user, or null without a session.
   */
  readonly getUser: () => Promise<HubUser | null>;

  /**
   * Sends the user to sign in again, returning to the page they were on, when the backend refuses their token. For a
   * page, server component, or server action.
   */
  readonly redirectToSignIn: () => Promise<never>;

  /**
   * The route handler for the app's `app/session-expired/route.ts`, which ends the app's session without signing out
   * of the hub, and returns to the page the user was on.
   */
  readonly sessionExpired: (request: NextRequest) => Promise<NextResponse>;

  /**
   * Signs the user out of the app and of the hub. For a server action.
   */
  readonly signOut: () => Promise<never>;
}

export type { HubAuth };
