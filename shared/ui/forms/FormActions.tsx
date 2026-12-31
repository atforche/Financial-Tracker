import { Button, Stack } from "@mui/material";
import type { JSX, ReactNode } from "react";

/**
 * Props for the FormActions component.
 */
interface FormActionsProps {
  readonly submitLabel: string;
  readonly canSubmit: boolean;
  readonly pending: boolean;
  readonly onReset: () => void;
  readonly onSubmit: () => void;

  /**
   * Other actions, shown first.
   */
  readonly children?: ReactNode;
}

/**
 * The buttons that end a form made of several cards: reset and submit.
 */
const FormActions = function ({
  submitLabel,
  canSubmit,
  pending,
  onReset,
  onSubmit,
  children,
}: FormActionsProps): JSX.Element {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={1.5}
      justifyContent="flex-end"
    >
      {children}
      <Button variant="outlined" disabled={pending} onClick={onReset}>
        Reset
      </Button>
      <Button
        variant="contained"
        loading={pending}
        disabled={!canSubmit}
        onClick={onSubmit}
      >
        {submitLabel}
      </Button>
    </Stack>
  );
};

export default FormActions;
