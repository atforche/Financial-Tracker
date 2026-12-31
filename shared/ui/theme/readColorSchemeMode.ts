import {
  type ColorSchemeMode,
  colorSchemeCookieName,
  parseColorSchemeMode,
} from "./colorSchemeCookie";
import { cookies } from "next/headers";

/**
 * Reads the suite-wide colour scheme from the request's cookie, so a page is drawn in it from the start.
 */
const readColorSchemeMode = async function (): Promise<ColorSchemeMode> {
  return parseColorSchemeMode(
    (await cookies()).get(colorSchemeCookieName)?.value,
  );
};

export default readColorSchemeMode;
