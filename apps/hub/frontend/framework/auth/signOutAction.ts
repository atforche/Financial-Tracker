"use server";

import hubAuth from "@/auth";

/**
 * Signs the user out of the launcher and of the identity service, which signs them out of every app.
 */
const signOutAction = async function (): Promise<never> {
  return hubAuth.signOut();
};

export default signOutAction;
