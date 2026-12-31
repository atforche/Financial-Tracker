import "server-only";

import type { Client } from "openapi-fetch";
import createSharedApiClient from "@shared/ui/data/createApiClient";
import hubAuth from "@/auth";
import type { paths } from "@/framework/data/api";

/**
 * Creates a client for the Financial Tracker's backend, as the signed-in user.
 */
const createApiClient = async function (): Promise<Client<paths>> {
  return createSharedApiClient<paths>({
    apiUrl: process.env["API_URL"] ?? "",
    accessToken: await hubAuth.getAccessToken(),
    onUnauthorized: hubAuth.redirectToSignIn,
  });
};

export default createApiClient;
