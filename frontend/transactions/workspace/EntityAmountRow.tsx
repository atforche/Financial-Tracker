"use client";

import { Box, Stack } from "@mui/material";
import {
  type JSX,
  type ReactNode,
  createContext,
  useContext,
  useState,
} from "react";

/**
 * Context exposing the element below the enclosing row, so that a nested account or fund can render its balances and
 * posting controls across the full width of the frame.
 */
const RowFooterSlotContext = createContext<HTMLElement | null>(null);

/**
 * Gets the element below the enclosing row, if any.
 */
const useRowFooterSlot = function (): HTMLElement | null {
  return useContext(RowFooterSlotContext);
};

/**
 * Width of a viewed amount on phones. Matches the width on larger screens until that would take over half the row, so
 * the amount doesn't jump as the screen narrows.
 */
const viewedAmountWidth = "min(220px, calc(50% - 8px))";

/**
 * Props for the EntityAmountRow component.
 */
interface EntityAmountRowProps {
  readonly readOnly: boolean;
  readonly children: ReactNode;
}

/**
 * Displays an account, location, or fund beside its amount, with any viewed balances and posting controls below.
 */
const EntityAmountRow = function ({
  readOnly,
  children,
}: EntityAmountRowProps): JSX.Element {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <RowFooterSlotContext.Provider value={slot}>
      <Stack
        // Viewing keeps the name and amount on one row on phones, since neither needs an input's width
        direction={{ xs: readOnly ? "row" : "column", sm: "row" }}
        spacing={2}
        alignItems={{
          xs: readOnly ? "flex-start" : "stretch",
          sm: "flex-start",
        }}
      >
        {children}
      </Stack>
      <Box ref={setSlot} sx={{ "&:empty": { display: "none" } }} />
    </RowFooterSlotContext.Provider>
  );
};

export default EntityAmountRow;
export { useRowFooterSlot, viewedAmountWidth };
