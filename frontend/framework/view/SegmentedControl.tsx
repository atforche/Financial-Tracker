"use client";

import { Box, ButtonBase, Tooltip } from "@mui/material";
import type { JSX, KeyboardEvent, ReactNode } from "react";

/**
 * An option displayed by the SegmentedControl component.
 */
interface SegmentedControlOption<TValue extends string> {
  readonly value: TValue;
  readonly label: ReactNode;

  /**
   * Names an option whose label is only an icon.
   */
  readonly ariaLabel?: string;
  readonly tooltip?: string;
  readonly disabled?: boolean;
}

/**
 * Props for the SegmentedControl component.
 */
interface SegmentedControlProps<TValue extends string> {
  /**
   * Describes what is being chosen to screen readers.
   */
  readonly label: string;

  /**
   * The selected option, or null when none of them apply yet.
   */
  readonly value: TValue | null;
  readonly options: readonly SegmentedControlOption<TValue>[];
  readonly onChange: (value: TValue) => void;
  readonly fullWidth?: boolean;

  /**
   * Makes the options tabs, giving the IDs that link each one to its panel.
   */
  readonly getTabIds?: (value: TValue) => {
    readonly tab: string;
    readonly panel: string;
  };
}

/**
 * Moves focus between tabs with the arrow, Home, and End keys, wrapping at the ends.
 */
const moveTabFocus = function (event: KeyboardEvent<HTMLElement>): void {
  // Leaves browser shortcuts such as Alt+Left alone
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }
  const tabs = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      '[role="tab"]:not([disabled])',
    ),
  ];
  const current = tabs.findIndex((tab) => tab === document.activeElement);
  const next = {
    ArrowLeft: current - 1,
    ArrowRight: (current + 1) % tabs.length,
    Home: 0,
    End: -1,
  }[event.key];
  if (current !== -1 && next !== undefined) {
    event.preventDefault();
    tabs.at(next)?.focus();
  }
};

/**
 * Displays an exclusive selection that can't be cleared as segments in a rounded track. The one style for switching
 * views and choosing from a few presets.
 */
const SegmentedControl = function <TValue extends string>({
  label,
  value,
  options,
  onChange,
  fullWidth = false,
  getTabIds,
}: SegmentedControlProps<TValue>): JSX.Element {
  return (
    <Box
      role={getTabIds === undefined ? "group" : "tablist"}
      aria-label={label}
      onKeyDown={getTabIds === undefined ? undefined : moveTabFocus}
      sx={{
        display: "flex",
        // Phones stretch the control across any room left in its row
        flex: { xs: "1 1 auto", sm: "none" },
        width: fullWidth ? "100%" : { sm: "fit-content" },
        maxWidth: "100%",
        gap: 0.5,
        p: 0.5,
        borderRadius: 2,
        bgcolor: "action.hover",
        overflowX: "auto",
      }}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const ids = getTabIds?.(option.value);
        const segment = (
          <ButtonBase
            key={option.value}
            disabled={option.disabled === true}
            aria-label={option.ariaLabel}
            onClick={() => {
              if (!isSelected) {
                onChange(option.value);
              }
            }}
            {...(ids === undefined
              ? { "aria-pressed": isSelected }
              : {
                  role: "tab",
                  id: ids.tab,
                  "aria-controls": ids.panel,
                  "aria-selected": isSelected,
                  tabIndex: isSelected ? 0 : -1,
                })}
            sx={{
              flex: fullWidth ? "1 0 auto" : { xs: "1 0 auto", sm: "none" },
              minHeight: { xs: 44, sm: 34 },
              // Lets three short phrases fit beside each other on phones
              px: { xs: 1, sm: 2 },
              py: 0.5,
              borderRadius: 1.5,
              typography: "body2",
              whiteSpace: "nowrap",
              color: isSelected ? "primary.main" : "text.secondary",
              fontWeight: isSelected ? 600 : 500,
              ...(isSelected
                ? { bgcolor: "background.paper", boxShadow: 1 }
                : { "&:hover": { color: "text.primary" } }),
              "&.Mui-disabled": { color: "text.disabled" },
              "&.Mui-focusVisible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                outlineOffset: -2,
              },
            }}
          >
            {option.label}
          </ButtonBase>
        );
        if (option.tooltip === undefined) {
          return segment;
        }
        return (
          <Tooltip
            key={option.value}
            title={option.tooltip}
            describeChild={option.ariaLabel === undefined}
          >
            {/* Disabled buttons do not fire pointer events, so the tooltip listens on a wrapping element instead */}
            {option.disabled === true ? <span>{segment}</span> : segment}
          </Tooltip>
        );
      })}
    </Box>
  );
};

export default SegmentedControl;
export type { SegmentedControlOption };
