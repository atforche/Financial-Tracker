"use client";

import previewTransaction, {
  type TransactionPreviewPayload,
} from "@/transactions/workspace/previewTransaction";
import type { Transaction } from "@/transactions/types";
import useDebouncedRequest from "@/framework/data/useDebouncedRequest";

/**
 * Previews the transaction the provided payload would produce once saved, including its balances.
 * While a new preview is loading, the previous one is returned as stale so its balances don't disappear between
 * edits. The preview is null when there is no valid payload or it cannot be previewed. When editing a saved
 * transaction, the saved preview is used for the initial payload, since that payload reproduces it.
 */
const useTransactionPreview = function (
  payload: TransactionPreviewPayload | null,
  savedPreview: Transaction | null = null,
): {
  readonly preview: Transaction | null;
  readonly isPreviewStale: boolean;
} {
  const { result, isStale } = useDebouncedRequest({
    key: payload === null ? null : JSON.stringify(payload),
    request: async () =>
      payload === null ? null : previewTransaction(payload),
    initialValue: savedPreview,
  });
  const preview = payload === null ? null : (result?.value ?? null);
  return { preview, isPreviewStale: preview !== null && isStale };
};

export default useTransactionPreview;
