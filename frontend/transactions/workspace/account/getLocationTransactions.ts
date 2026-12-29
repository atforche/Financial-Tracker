"use server";

import type { Transaction } from "@/transactions/types";
import { TransactionSortModel } from "@/framework/data/api";
import createApiClient from "@/framework/data/createApiClient";

/**
 * Enough to find the last two on one side, even when a location has a few recent ones on the other.
 */
const transactionLimit = 10;

/**
 * Server action that gets the latest transactions at a location, latest first, or null when they cannot be retrieved.
 */
const getLocationTransactions = async function (
  locationId: string,
): Promise<Transaction[] | null> {
  const client = await createApiClient();
  const { data } = await client.GET("/transactions", {
    params: {
      query: {
        "Filter.LocationIds": [locationId],
        Sort: TransactionSortModel.DateDescending,
        Limit: transactionLimit,
      },
    },
  });
  return data?.items ?? null;
};

export default getLocationTransactions;
