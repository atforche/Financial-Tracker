/**
 * Returns a path on the app for a callback URL, or the home page when it points anywhere else. The callback is parsed
 * the way a browser would parse it, so characters browsers ignore, such as tabs and newlines, cannot disguise an
 * external URL as a path.
 */
const getCallbackPath = function (
  callbackUrl: string | null | undefined,
  appUrl: string,
): string {
  if (typeof callbackUrl !== "string" || callbackUrl === "") {
    return "/";
  }
  try {
    const { origin } = new URL(appUrl);
    const callback = new URL(callbackUrl, origin);
    if (callback.origin !== origin) {
      return "/";
    }
    // A path starting with "//" would itself be read as a link to another host.
    const path = callback.pathname.replace(/^\/+/u, "/");
    return `${path}${callback.search}${callback.hash}`;
  } catch {
    return "/";
  }
};

export { getCallbackPath };
