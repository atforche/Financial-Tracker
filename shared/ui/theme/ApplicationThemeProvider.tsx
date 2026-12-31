"use client";

import {
  type ColorSchemeMode,
  colorSchemeStorageKey,
  cookieStorageManager,
} from "./colorSchemeCookie";
import type { JSX, ReactNode } from "react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";

/**
 * Props for the ApplicationThemeProvider component.
 */
interface ApplicationThemeProviderProps {
  /**
   * The colour scheme the server read from the suite-wide cookie.
   */
  readonly mode: ColorSchemeMode;
  readonly children: ReactNode;
}

/**
 * The shared light and dark theme configuration for the application.
 */
const applicationTheme = createTheme({
  colorSchemes: {
    dark: true,
    light: true,
  },
  cssVariables: {
    colorSchemeSelector: "data",
  },
});

/**
 * Applies the selected application color scheme and global baseline styles.
 */
const ApplicationThemeProvider = function ({
  mode,
  children,
}: ApplicationThemeProviderProps): JSX.Element {
  return (
    <ThemeProvider
      theme={applicationTheme}
      defaultMode={mode}
      modeStorageKey={colorSchemeStorageKey}
      storageManager={cookieStorageManager}
      disableTransitionOnChange
    >
      <CssBaseline enableColorScheme />
      {children}
    </ThemeProvider>
  );
};

export default ApplicationThemeProvider;
