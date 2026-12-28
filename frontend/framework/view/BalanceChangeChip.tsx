import { Box, Chip, type ChipProps } from "@mui/material";
import { ArrowForward } from "@mui/icons-material";
import type { JSX } from "react";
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
 * Displays a compact currency change from a previous value to a new value.
 */
const BalanceChangeChip = function ({
  label,
  previousValue,
  newValue,
  color,
}: BalanceChangeChipProps): JSX.Element {
  return (
    <Chip
      variant="outlined"
      color={color}
      // Wraps the amounts below the label where there is no room for both, rather than cutting them off
      sx={{
        height: "auto",
        minHeight: 32,
        maxWidth: "100%",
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
