"use client";

import { Box, Stack } from "@mui/material";
import { type JSX, type ReactNode, useId } from "react";
import SegmentedControl from "@/framework/view/SegmentedControl";
import useSearchParamUpdater from "@/framework/routes/useSearchParamUpdater";
import { useSearchParams } from "next/navigation";

/**
 * A tab whose selection is stored in the URL.
 */
interface UrlTab {
  readonly value: string;
  readonly label: string;
  readonly content: ReactNode;

  /**
   * Controls for this tab's content, shown beside the tabs.
   */
  readonly controls?: ReactNode;
}

/**
 * Props for the UrlTabs component.
 */
interface UrlTabsProps {
  readonly label: string;
  readonly paramName: string;
  readonly tabs: readonly [UrlTab, ...UrlTab[]];
}

/**
 * Shows one view at a time behind a segmented control and keeps the selected view in the URL.
 */
const UrlTabs = function ({
  label,
  paramName,
  tabs,
}: UrlTabsProps): JSX.Element {
  const id = useId();
  const searchParams = useSearchParams();
  const updateParams = useSearchParamUpdater([]);
  const requestedTab = searchParams.get(paramName);
  const activeTab = tabs.find((tab) => tab.value === requestedTab) ?? tabs[0];

  return (
    <Box sx={{ width: "100%", minWidth: 0 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{
          alignItems: { xs: "stretch", sm: "center" },
          justifyContent: "space-between",
          mb: 2,
        }}
      >
        <SegmentedControl
          label={label}
          value={activeTab.value}
          options={tabs}
          onChange={(value) => {
            updateParams((params) => {
              if (value === tabs[0].value) {
                params.delete(paramName);
              } else {
                params.set(paramName, value);
              }
            });
          }}
          getTabIds={(value) => ({
            tab: `${id}-${value}-tab`,
            panel: `${id}-${value}-panel`,
          })}
        />
        {activeTab.controls === undefined ? null : (
          // Sits at the far side, so it doesn't read as more tabs
          <Box
            sx={{
              display: "flex",
              flex: { sm: 1 },
              flexWrap: "wrap",
              justifyContent: "flex-end",
              gap: 1.5,
              minWidth: 0,
            }}
          >
            {activeTab.controls}
          </Box>
        )}
      </Stack>
      <Box
        role="tabpanel"
        id={`${id}-${activeTab.value}-panel`}
        aria-labelledby={`${id}-${activeTab.value}-tab`}
      >
        {activeTab.content}
      </Box>
    </Box>
  );
};

export default UrlTabs;
