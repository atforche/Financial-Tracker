/**
 * How long before the access token expires that the proxy refreshes it. Pages read the token from the request's
 * cookies and cannot refresh it themselves, so the token must stay valid for the rest of the request after the
 * proxy has looked at it.
 */
const accessTokenRefreshMarginMilliseconds = 2 * 60 * 1000;

/**
 * Returns whether the access token should be refreshed before the request goes on. A token without an expiry is
 * refreshed, since there is no other way to know it is still valid.
 */
const shouldRefreshAccessToken = function (
  expiresAt: Date | undefined,
  now: Date,
): boolean {
  return (
    typeof expiresAt === "undefined" ||
    expiresAt.getTime() - accessTokenRefreshMarginMilliseconds <= now.getTime()
  );
};

export { accessTokenRefreshMarginMilliseconds, shouldRefreshAccessToken };
