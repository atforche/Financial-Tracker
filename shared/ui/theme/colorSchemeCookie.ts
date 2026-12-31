import type { StorageManager } from "@mui/system";

/**
 * Whether pages follow the system's colour scheme or always use light or dark.
 */
type ColorSchemeMode = "system" | "light" | "dark";

/**
 * The cookie that holds the colour scheme for every app in the suite.
 */
const colorSchemeCookieName = "forche-color-scheme";

/**
 * The storage key Material UI is told to use. Nothing writes to it, so its startup script always falls back to the
 * mode the server read from the cookie, never to a choice left in local storage.
 */
const colorSchemeStorageKey = "forche-color-scheme";

/**
 * Returns the mode a cookie value names, or "system" for anything else.
 */
const parseColorSchemeMode = function (
  value: string | null | undefined,
): ColorSchemeMode {
  return value === "light" || value === "dark" ? value : "system";
};

/**
 * Returns the cookie's value in the current document, if it has one.
 */
const readCookie = function (): string | undefined {
  return document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${colorSchemeCookieName}=`))
    ?.slice(colorSchemeCookieName.length + 1);
};

/**
 * Keeps Material UI's colour scheme in the suite-wide cookie instead of local storage, which each subdomain has its
 * own of. The cookie is set for the current host: the apps page is at the root domain, so the cookie reaches every
 * app's subdomain. Locally every app is on localhost, which a host-only cookie already spans.
 */
const cookieStorageManager: StorageManager = function ({ key }) {
  return {
    get: (defaultValue: unknown): unknown => {
      if (typeof document === "undefined" || key !== colorSchemeStorageKey) {
        return defaultValue;
      }
      return readCookie() ?? defaultValue;
    },
    set: (value: unknown): void => {
      if (key !== colorSchemeStorageKey || typeof value !== "string") {
        return;
      }
      const { hostname, protocol } = window.location;
      const domain = hostname === "localhost" ? "" : `; Domain=${hostname}`;
      const secure = protocol === "https:" ? "; Secure" : "";
      document.cookie = `${colorSchemeCookieName}=${parseColorSchemeMode(value)}; Path=/; Max-Age=31536000; SameSite=Lax${domain}${secure}`;
    },
    subscribe: () => () => undefined,
  };
};

export type { ColorSchemeMode };
export {
  colorSchemeCookieName,
  colorSchemeStorageKey,
  cookieStorageManager,
  parseColorSchemeMode,
};
