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
   * Ends the app's session without signing out of the hub. For a route handler or server action.
   */
  readonly clearSession: () => Promise<void>;

  /**
   * Signs the user out of the app and of the hub. For a server action.
   */
  readonly signOut: () => Promise<never>;
}

export type { HubAuth };
