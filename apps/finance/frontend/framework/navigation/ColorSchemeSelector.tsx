"use client";

import { Stack, Typography } from "@mui/material";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import type { JSX } from "react";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import SegmentedControl from "@/framework/view/SegmentedControl";
import SettingsBrightnessOutlined from "@mui/icons-material/SettingsBrightnessOutlined";
import { useColorScheme } from "@mui/material/styles";

const colorSchemeOptions = [
  {
    value: "system",
    label: <SettingsBrightnessOutlined fontSize="small" />,
    ariaLabel: "Use system color scheme",
    tooltip: "System",
  },
  {
    value: "light",
    label: <LightModeOutlined fontSize="small" />,
    ariaLabel: "Use light color scheme",
    tooltip: "Light",
  },
  {
    value: "dark",
    label: <DarkModeOutlined fontSize="small" />,
    ariaLabel: "Use dark color scheme",
    tooltip: "Dark",
  },
] as const;

/**
 * Selects whether the application follows the system color scheme or uses a fixed scheme.
 */
const ColorSchemeSelector = function (): JSX.Element | null {
  const { mode, setMode } = useColorScheme();

  if (mode === undefined) {
    return null;
  }

  return (
    <Stack spacing={0.75} sx={{ mt: 2 }}>
      <Typography variant="caption" color="text.secondary">
        Color scheme
      </Typography>
      <SegmentedControl
        label="Color scheme"
        value={mode}
        options={colorSchemeOptions}
        onChange={setMode}
        fullWidth
      />
    </Stack>
  );
};

export default ColorSchemeSelector;
