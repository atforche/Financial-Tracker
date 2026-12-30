import { Button, Stack, Typography } from "@mui/material";
import InsetFrame from "@/framework/view/InsetFrame";
import type { JSX } from "react";

/**
 * Props for the LastTimeOffer component.
 */
interface LastTimeOfferProps {
  readonly description: string;

  /**
   * Fills in the form, or null when it already was and this is only for reference.
   */
  readonly onUse: (() => void) | null;
}

/**
 * Shows the last transaction at a location and offers to fill in the form from it.
 */
const LastTimeOffer = function ({
  description,
  onUse,
}: LastTimeOfferProps): JSX.Element {
  return (
    <InsetFrame sx={{ px: 1.5, py: 1 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        sx={{
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
        }}
      >
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
          {description}
        </Typography>
        {onUse === null ? null : (
          <Button
            size="small"
            // Lines its label up with the text above it
            sx={{ flexShrink: 0, ml: { xs: "-5px", sm: 0 } }}
            onClick={onUse}
          >
            Use these details
          </Button>
        )}
      </Stack>
    </InsetFrame>
  );
};

export default LastTimeOffer;
