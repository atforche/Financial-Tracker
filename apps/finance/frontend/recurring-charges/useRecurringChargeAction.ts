import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Running an action on a recurring charge.
 */
interface RecurringChargeAction {
  readonly pending: boolean;

  /**
   * Why the latest action failed, or null when it didn't.
   */
  readonly error: string | null;
  readonly clearError: () => void;

  /**
   * Runs an action that returns why it failed, then refreshes the page and runs the callback when it didn't.
   */
  readonly run: (
    action: () => Promise<string | null>,
    onSuccess?: () => void,
  ) => void;
}

/**
 * Runs actions on recurring charges, one at a time.
 */
const useRecurringChargeAction = function (): RecurringChargeAction {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return {
    pending,
    error,
    clearError: (): void => {
      setError(null);
    },
    run: (action, onSuccess): void => {
      setError(null);
      startTransition(async () => {
        const failure = await action();
        if (failure !== null) {
          setError(failure);
          return;
        }
        router.refresh();
        onSuccess?.();
      });
    },
  };
};

export default useRecurringChargeAction;
