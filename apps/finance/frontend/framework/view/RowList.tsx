"use client";

import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import type { JSX, ReactNode } from "react";
import usePageState, { isBoolean } from "@/framework/routes/usePageState";
import ChevronRight from "@mui/icons-material/ChevronRight";
import Link from "next/link";
import type { Route } from "next";

/**
 * One row of a RowList.
 */
interface RowListItem {
  readonly key: string;
  readonly href: Route;
  readonly leading: string;
  readonly title: string;
  readonly detail: string;
  readonly value: string;
  readonly valueColor?: string;
  readonly tag?: string;

  /**
   * Shown in place of the row's arrow when the link does something other than open the item.
   */
  readonly icon?: ReactNode;

  /**
   * Icon buttons shown in place of the row's arrow, or before its icon. They overlay the link, since a link can't contain
   * a button.
   */
  readonly actions?: readonly {
    readonly key: string;
    readonly button: ReactNode;
  }[];
}

/**
 * Props for the RowList component.
 */
interface RowListProps {
  readonly rows: readonly RowListItem[];
  readonly initialRowCount?: number;

  /**
   * Keeps whether the list is expanded with the page visit; needed only to tell apart several lists on one page.
   */
  readonly stateKey?: string;
}

const actionWidth = 36;

/**
 * Lists linked items as compact rows on a surface, one line each on wider screens and two on a phone. A long list
 * starts collapsed and expands in place.
 */
const RowList = function ({
  rows,
  initialRowCount = 10,
  stateKey = "rowList",
}: RowListProps): JSX.Element {
  const [showAll, setShowAll] = usePageState(stateKey, false, isBoolean);
  const visibleRows = showAll ? rows : rows.slice(0, initialRowCount);
  return (
    <Stack>
      {visibleRows.map((row, index) => (
        <Stack
          key={row.key}
          sx={{
            position: "relative",
            borderTop: index === 0 ? "none" : "1px solid",
            borderColor: "divider",
          }}
        >
          <ButtonBase
            component={Link}
            href={row.href}
            sx={{
              display: "grid",
              alignItems: "center",
              columnGap: 2,
              rowGap: 0.25,
              gridTemplateColumns: {
                xs: "6rem minmax(0, 1fr) auto auto",
                md: "6rem minmax(0, 2fr) minmax(0, 1.5fr) 7.5rem auto",
              },
              gridTemplateAreas: {
                xs: `"title title value chevron" "leading detail detail chevron"`,
                md: `"leading title detail value chevron"`,
              },
              px: 1,
              py: 1,
              width: "100%",
              textAlign: "left",
              "&:hover": { bgcolor: "action.hover" },
            }}
          >
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ gridArea: "leading", whiteSpace: "nowrap" }}
            >
              {row.leading}
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              sx={{ gridArea: "title", alignItems: "center", minWidth: 0 }}
            >
              <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                {row.title}
              </Typography>
              {row.tag === undefined ? null : (
                <Chip label={row.tag} size="small" variant="outlined" />
              )}
            </Stack>
            <Typography
              variant="body2"
              color="text.secondary"
              noWrap
              sx={{ gridArea: "detail" }}
            >
              {row.detail}
            </Typography>
            <Typography
              variant="body2"
              sx={{
                gridArea: "value",
                color: row.valueColor,
                fontWeight: 600,
                textAlign: "right",
                whiteSpace: "nowrap",
              }}
            >
              {row.value}
            </Typography>
            <Box
              sx={{
                gridArea: "chevron",
                display: "flex",
                // Leaves room for the buttons, of which the last takes the arrow's place when there is no icon
                pl: `${(Math.max((row.actions?.length ?? 0) - (row.icon === undefined ? 1 : 0), 0) * actionWidth).toString()}px`,
              }}
            >
              {row.icon ?? (
                <ChevronRight
                  fontSize="small"
                  color="action"
                  // Still takes its space behind an action, so the columns line up with other rows
                  sx={{
                    visibility:
                      row.actions === undefined ? "visible" : "hidden",
                  }}
                />
              )}
            </Box>
          </ButtonBase>
          {row.actions === undefined ? null : (
            <Box
              sx={{
                position: "absolute",
                top: 0,
                bottom: 0,
                // Centers the last button where the arrow would be
                right: row.icon === undefined ? 0 : actionWidth,
                display: "flex",
                alignItems: "center",
                // Leaves the space around the button to the link underneath
                pointerEvents: "none",
                "& button": { p: 0.75, pointerEvents: "auto" },
              }}
            >
              {row.actions.map(({ key, button }) => (
                <Box
                  key={key}
                  sx={{
                    width: actionWidth,
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
                  {button}
                </Box>
              ))}
            </Box>
          )}
        </Stack>
      ))}
      {!showAll && rows.length > initialRowCount ? (
        <Button
          size="small"
          onClick={() => {
            setShowAll(true);
          }}
          sx={{ alignSelf: "flex-end", mt: 1 }}
        >
          Show all {rows.length}
        </Button>
      ) : null}
    </Stack>
  );
};

export default RowList;
