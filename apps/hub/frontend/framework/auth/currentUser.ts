import "server-only";

import { cache } from "react";
import type { components } from "@/framework/data/api";
import createApiClient from "@/framework/data/createApiClient";

/**
 * The signed-in user, with the apps they may use and their role in each.
 */
type CurrentUser = components["schemas"]["CurrentUserModel"];

/**
 * Loads the signed-in user once per request, or null when the identity service refuses them, as for a disabled user.
 */
const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const apiClient = await createApiClient();
  const response = await apiClient.GET("/users/me");
  if (response.response.status === 403) {
    return null;
  }
  if (response.error !== undefined) {
    throw new Error("The signed-in user could not be loaded.", {
      cause: response.error,
    });
  }
  return response.data;
});

export default getCurrentUser;
