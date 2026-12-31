import createClient, { type Client, type Middleware } from "openapi-fetch";

/**
 * What an app supplies to call its backend.
 */
interface ApiClientOptions {
  /**
   * The backend's base URL.
   */
  readonly apiUrl: string;

  /**
   * The signed-in user's access token, or null without a usable session.
   */
  readonly accessToken: string | null;

  /**
   * Sends the user to sign in again, when there is no token or the backend refuses it.
   */
  readonly onUnauthorized: () => Promise<never>;
}

/**
 * Gives a failed response with no body, such as a 403 after the user loses write access, an empty problem body.
 * Without one openapi-fetch reports no error, so the caller would treat the failure as a success.
 */
const describeEmptyErrors: Middleware = {
  async onResponse({ response }) {
    if (response.ok || (await response.clone().text()) !== "") {
      return undefined;
    }
    return Response.json(
      { status: response.status },
      { status: response.status, statusText: response.statusText },
    );
  },
};

/**
 * Creates a client for an app's backend that sends the user's access token, and sends the user to sign in again when
 * there is no token or the backend refuses it.
 */
const createApiClient = async function <Paths extends object>(
  options: ApiClientOptions,
): Promise<Client<Paths>> {
  if (options.apiUrl.trim() === "") {
    throw new Error(
      "The API URL must be configured before using the API client.",
    );
  }
  if (options.accessToken === null || options.accessToken === "") {
    return options.onUnauthorized();
  }

  const client = createClient<Paths>({
    baseUrl: options.apiUrl,
    headers: { Authorization: `Bearer ${options.accessToken}` },
  });
  client.use(
    {
      async onResponse({ response }) {
        if (response.status === 401) {
          await options.onUnauthorized();
        }
        return undefined;
      },
    },
    describeEmptyErrors,
  );
  return client;
};

export type { ApiClientOptions };
export default createApiClient;
