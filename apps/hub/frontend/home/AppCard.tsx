import {
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import type { JSX } from "react";

/**
 * One app the user may open from the launcher.
 */
const AppCard = function ({
  name,
  description,
  icon,
  href,
}: {
  readonly name: string;
  readonly description: string;
  readonly icon: JSX.Element;

  /**
   * Where the card leads: an app's own address, or a page of the launcher.
   */
  readonly href: string;
}): JSX.Element {
  return (
    <Card variant="outlined" sx={{ height: "100%" }}>
      <CardActionArea href={href} sx={{ height: "100%" }}>
        <CardContent>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Stack sx={{ color: "primary.main" }}>{icon}</Stack>
            <Stack spacing={0.5} sx={{ minWidth: 0 }}>
              <Typography variant="h6">{name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {description}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};

export default AppCard;
