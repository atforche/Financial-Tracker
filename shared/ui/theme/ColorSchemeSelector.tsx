"use client";

import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import type { JSX } from "react";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import SegmentedControl from "../view/SegmentedControl";
import SettingsBrightnessOutlined from "@mui/icons-material/SettingsBrightnessOutlined";
import { Stack } from "@mui/material";
import { useColorScheme } from "@mui/material/styles";

const colorSchemeOptions = [
  {
    value: "system",
    label: (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <SettingsBrightnessOutlined fontSize="small" />
        <span>System</span>
      </Stack>
    ),
    ariaLabel: "Use system color scheme",
  },
  {
    value: "light",
    label: (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <LightModeOutlined fontSize="small" />
        <span>Light</span>
      </Stack>
    ),
    ariaLabel: "Use light color scheme",
  },
  {
    value: "dark",
    label: (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <DarkModeOutlined fontSize="small" />
        <span>Dark</span>
      </Stack>
    ),
    ariaLabel: "Use dark color scheme",
  },
] as const;

/**
 * Selects whether every app follows the system color scheme or always uses light or dark. The choice is kept in the
 * suite-wide cookie, so it applies in every app.
 */
const ColorSchemeSelector = function (): JSX.Element | null {
  const { mode, setMode } = useColorScheme();

  if (mode === undefined) {
    return null;
  }

  return (
    <SegmentedControl
      label="Color scheme"
      value={mode}
      options={colorSchemeOptions}
      onChange={setMode}
    />
  );
};

export default ColorSchemeSelector;
