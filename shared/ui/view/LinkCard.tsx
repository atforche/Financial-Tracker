"use client";

import { Box, Paper, Stack, Typography } from "@mui/material";
import type { JSX, ReactNode } from "react";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";
import Link from "next/link";

/**
 * Props for the LinkCard component.
 */
interface LinkCardProps {
  readonly title: string;
  readonly description: string;

  /**
   * An icon or logo shown before the title, about 40 pixels wide.
   */
  readonly icon: ReactNode;
  readonly href: string;
}

/**
 * A card that opens a page or another app: an icon, a title, and a line saying what is there. It is styled like the
 * other cards, with a coloured border on hover.
 */
const LinkCard = function ({
  title,
  description,
  icon,
  href,
}: LinkCardProps): JSX.Element {
  return (
    <Paper
      component={Link}
      href={href}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        height: "100%",
        p: { xs: 1.5, sm: 2 },
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 3,
        color: "inherit",
        textDecoration: "none",
        "&:hover": { borderColor: "primary.main" },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexShrink: 0,
          width: 40,
          justifyContent: "center",
          color: "primary.main",
        }}
      >
        {icon}
      </Box>
      <Stack spacing={0.25} sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {description}
        </Typography>
      </Stack>
      <KeyboardArrowRight sx={{ color: "text.secondary", fontSize: 22 }} />
    </Paper>
  );
};

export default LinkCard;
