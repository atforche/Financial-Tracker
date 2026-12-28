"use client";

import previewTransaction, {
  type TransactionPreviewPayload,
} from "@/transactions/workspace/previewTransaction";
import { useEffect, useRef, useState } from "react";
import type { Transaction } from "@/transactions/types";

/**
 * Delay after the last edit before requesting a preview, so typing does not send a request per keystroke.
 */
const previewDelayMilliseconds = 300;

/**
 * A preview and the serialized payload it was produced for.
 */
interface TransactionPreview {
  readonly payloadKey: string;
  readonly transaction: Transaction;
}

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
  const payloadKey = payload === null ? null : JSON.stringify(payload);
  const [preview, setPreview] = useState<TransactionPreview | null>(() =>
    payloadKey === null || savedPreview === null
      ? null
      : { payloadKey, transaction: savedPreview },
  );
  const latestPayload = useRef(payload);
  const latestPreviewKey = useRef(preview?.payloadKey ?? null);

  useEffect(() => {
    latestPayload.current = payload;
    latestPreviewKey.current = preview?.payloadKey ?? null;
  });

  useEffect(() => {
    const requestedPayload = latestPayload.current;
    if (
      payloadKey === null ||
      requestedPayload === null ||
      latestPreviewKey.current === payloadKey
    ) {
      return undefined;
    }
    let cancelled = false;
    const timeout = setTimeout(() => {
      previewTransaction(requestedPayload)
        .then((transaction) => {
          if (!cancelled) {
            setPreview(
              transaction === null ? null : { payloadKey, transaction },
            );
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPreview(null);
          }
        });
    }, previewDelayMilliseconds);
    return (): void => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [payloadKey]);

  return payloadKey === null || preview === null
    ? { preview: null, isPreviewStale: false }
    : {
        preview: preview.transaction,
        isPreviewStale: preview.payloadKey !== payloadKey,
      };
};

export default useTransactionPreview;
