"use client";

import { Box, Chip, type ChipProps } from "@mui/material";
import { type JSX, useContext } from "react";
import { ArrowForward } from "@mui/icons-material";
import BalancesUpdatingContext from "@/framework/view/BalancesUpdatingContext";
import { formatCurrency } from "@/framework/currencyHelpers";

/**
 * Props for the BalanceChangeChip component.
 */
interface BalanceChangeChipProps {
  readonly label: string;
  readonly previousValue: number;
  readonly newValue: number;
  readonly color?: ChipProps["color"];
}

/**
 * Displays a compact currency change from a previous value to a new value, dimmed while its values are out of date.
 */
const BalanceChangeChip = function ({
  label,
  previousValue,
  newValue,
  color,
}: BalanceChangeChipProps): JSX.Element {
  const isUpdating = useContext(BalancesUpdatingContext);
  return (
    <Chip
      variant="outlined"
      color={color}
      // Wraps the amounts below the label where there is no room for both, rather than cutting them off
      sx={{
        height: "auto",
        minHeight: 32,
        maxWidth: "100%",
        opacity: isUpdating ? 0.5 : 1,
        transition: "opacity 0.15s",
        "& .MuiChip-label": { whiteSpace: "normal", py: 0.5 },
      }}
      label={
        <Box
          component="span"
          sx={{
            display: "inline-flex",
            flexWrap: "wrap",
            alignItems: "center",
            lineHeight: 1.2,
            columnGap: 0.5,
          }}
        >
          <span>{label}:</span>
          <Box
            component="span"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.5,
              whiteSpace: "nowrap",
            }}
          >
            <span>{formatCurrency(previousValue)}</span>
            <ArrowForward aria-hidden="true" sx={{ fontSize: 16 }} />
            <span>{formatCurrency(newValue)}</span>
          </Box>
        </Box>
      }
    />
  );
};

export default BalanceChangeChip;
