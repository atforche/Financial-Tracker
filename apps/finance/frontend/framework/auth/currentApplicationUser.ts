import "server-only";

import type { components } from "@/framework/data/api";
import createApiClient from "@/framework/data/createApiClient";

/**
 * The application user for the current session.
 */
type CurrentApplicationUser = components["schemas"]["CurrentUserModel"];

/**
 * Result of loading the current application user.
 */
interface CurrentApplicationUserResult {
  readonly accessDenied: boolean;
  readonly user: CurrentApplicationUser | null;
}

/**
 * Loads the current signed-in user, with their role in the Financial Tracker, for the server session.
 */
const getCurrentApplicationUser =
  async function (): Promise<CurrentApplicationUserResult> {
    const apiClient = await createApiClient();
    const response = await apiClient.GET("/users/me");
    if (response.response.status === 401 || response.response.status === 403) {
      return { accessDenied: true, user: null };
    }
    if (response.error !== undefined) {
      throw new Error("The current application user could not be loaded.", {
        cause: response.error,
      });
    }

    return { accessDenied: false, user: response.data };
  };

export type { CurrentApplicationUser };
export default getCurrentApplicationUser;
