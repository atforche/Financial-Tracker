import {
  type ColorSchemeMode,
  colorSchemeStorageKey,
} from "./colorSchemeCookie";
import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import type { JSX } from "react";

/**
 * Applies the colour scheme before the page draws, so it never flashes the wrong one. Put it first in the body.
 */
const ColorSchemeScript = function ({
  mode,
}: {
  readonly mode: ColorSchemeMode;
}): JSX.Element {
  return (
    <InitColorSchemeScript
      attribute="data"
      defaultMode={mode}
      modeStorageKey={colorSchemeStorageKey}
    />
  );
};

export default ColorSchemeScript;
