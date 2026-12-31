/**
 * Returns the request's `Cookie` header with the cookies a response sets applied to it, so that pages rendered for
 * the same request see a token the proxy just refreshed. A cookie the response deletes, by an expiry in the past or a
 * zero `Max-Age`, is removed.
 */
const applySetCookies = function (
  cookieHeader: string | null,
  setCookies: readonly string[],
): string {
  const cookies = new Map<string, string>();
  for (const part of (cookieHeader ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator > 0) {
      cookies.set(
        part.slice(0, separator).trim(),
        part.slice(separator + 1).trim(),
      );
    }
  }
  for (const setCookie of setCookies) {
    const [pair = "", ...attributes] = setCookie.split(";");
    const separator = pair.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const name = pair.slice(0, separator).trim();
    const isDeleted = attributes.some((attribute) => {
      const [key = "", value = ""] = attribute
        .split("=")
        .map((text) => text.trim());
      return (
        (key.toLowerCase() === "max-age" && Number(value) <= 0) ||
        (key.toLowerCase() === "expires" && Date.parse(value) <= Date.now())
      );
    });
    if (isDeleted) {
      cookies.delete(name);
    } else {
      cookies.set(name, pair.slice(separator + 1).trim());
    }
  }
  return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
};

export { applySetCookies };
