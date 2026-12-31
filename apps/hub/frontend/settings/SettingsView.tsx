import { Stack, Typography } from "@mui/material";
import ColorSchemeSelector from "@shared/ui/theme/ColorSchemeSelector";
import ContentSurface from "@shared/ui/view/ContentSurface";
import type { JSX } from "react";
import PageLayout from "@shared/ui/view/PageLayout";
import WorkspaceHeader from "@shared/ui/view/WorkspaceHeader";

/**
 * Settings that apply in every app: for now, the colour scheme.
 */
const SettingsView = function (): JSX.Element {
  return (
    <PageLayout>
      <WorkspaceHeader title="Settings" action={null}>
        {null}
      </WorkspaceHeader>
      <ContentSurface>
        <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
          <Stack spacing={0.5}>
            <Typography variant="h6">Color scheme</Typography>
            <Typography variant="body2" color="text.secondary">
              Applies in every app, on this browser.
            </Typography>
          </Stack>
          <ColorSchemeSelector />
        </Stack>
      </ContentSurface>
    </PageLayout>
  );
};

export default SettingsView;
