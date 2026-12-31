"use client";

import { Button, Stack, Typography } from "@mui/material";
import ContentSurface from "./ContentSurface";
import type { JSX } from "react";
import PageLayout from "./PageLayout";

/**
 * Props for the AccessDeniedView component.
 */
interface AccessDeniedViewProps {
  readonly appName: string;

  /**
   * Signs the user out, as a server action, so they can sign in as someone else.
   */
  readonly onSignOut: () => Promise<void>;
}

/**
 * Explains that the signed-in user may not use the app, with a way to sign in as someone else.
 */
const AccessDeniedView = function ({
  appName,
  onSignOut,
}: AccessDeniedViewProps): JSX.Element {
  return (
    <PageLayout>
      <ContentSurface>
        <Typography variant="h5" color="error" sx={{ mb: 2 }}>
          Access Unavailable
        </Typography>
        <Stack spacing={2} alignItems="flex-start">
          <Typography>
            This account is not currently authorized to use {appName}. Contact
            an administrator if you believe this is an error.
          </Typography>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              onSignOut().catch(() => undefined);
            }}
          >
            Sign in as someone else
          </Button>
        </Stack>
      </ContentSurface>
    </PageLayout>
  );
};

export default AccessDeniedView;
