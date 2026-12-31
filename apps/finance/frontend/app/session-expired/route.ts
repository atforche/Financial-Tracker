import { type NextRequest, NextResponse } from "next/server";
import getCallbackPath from "@/framework/auth/callbackPath";
import hubAuth from "@/auth";

/**
 * Ends a session whose token the backend no longer accepts, then returns to the page the user was on, which signs
 * them in again through the hub. Pages cannot clear the session cookies themselves, so they redirect here.
 */
const GET = async function (request: NextRequest): Promise<NextResponse> {
  const callbackPath = getCallbackPath(
    request.nextUrl.searchParams.get("callbackUrl"),
  );
  await hubAuth.clearSession();
  /*
   * The location stays relative because behind the reverse proxy the request URL carries the internal
   * address of this server, which the browser cannot reach.
   */
  return new NextResponse(null, {
    status: 307,
    headers: { Location: callbackPath },
  });
};

export { GET };
