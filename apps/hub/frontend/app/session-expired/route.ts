import hubAuth from "@/auth";

/**
 * Ends a session whose token the backend no longer accepts, then returns to the page the user was on, which signs
 * them in again through the hub.
 */
const GET = hubAuth.sessionExpired;

export { GET };
