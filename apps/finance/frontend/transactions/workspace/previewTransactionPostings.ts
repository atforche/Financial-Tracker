"use server";

import type { PostTransactionRequest, Transaction } from "@/transactions/types";
import createApiClient from "@/framework/data/createApiClient";

/**
 * Payload for the preview transaction postings server action.
 */
interface TransactionPostingsPreviewPayload {
  readonly transactionId: string;
  readonly postings: PostTransactionRequest[];
}

/**
 * Server action that previews a transaction as it would be immediately after making the provided postings. Returns null
 * when they cannot be previewed.
 */
const previewTransactionPostings = async function ({
  transactionId,
  postings,
}: TransactionPostingsPreviewPayload): Promise<Transaction | null> {
  const client = await createApiClient();
  const { data } = await client.POST(
    "/transactions/{transactionId}/post/preview",
    {
      params: { path: { transactionId } },
      body: postings,
    },
  );
  return data ?? null;
};

export default previewTransactionPostings;
