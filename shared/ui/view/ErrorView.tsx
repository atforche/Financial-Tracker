"use client";

import { Button, Stack, Typography } from "@mui/material";
import ContentSurface from "./ContentSurface";
import type { JSX } from "react";
import PageLayout from "./PageLayout";

/**
 * Props for an app's error boundary, as Next.js passes them.
 */
interface ErrorViewProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

/**
 * Displays a recoverable error state for a route. Each app's `app/error.tsx` re-exports it.
 */
const ErrorView = function ({ error, reset }: ErrorViewProps): JSX.Element {
  return (
    <PageLayout>
      <ContentSurface>
        <Typography variant="h5" color="error" sx={{ mb: 2 }}>
          Unable To Load This Page
        </Typography>
        <Stack spacing={2} alignItems="flex-start">
          <Typography>
            Something went wrong while loading the requested data. Try the
            request again.
          </Typography>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              reset();
            }}
          >
            Try again
          </Button>
          {typeof error.digest === "string" ? (
            <Typography variant="caption" color="text.secondary">
              Reference: {error.digest}
            </Typography>
          ) : null}
        </Stack>
      </ContentSurface>
    </PageLayout>
  );
};

export default ErrorView;
