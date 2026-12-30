import type { AccountWithBalance } from "@/accounts/types";
import type { FundWithBalance } from "@/funds/types";
import type { Location } from "@/locations/types";
import createApiClient from "@/framework/data/createApiClient";
import unwrapApiResponse from "@/framework/data/unwrapApiResponse";

/**
 * What the recurring charge form chooses from.
 */
interface RecurringChargeFormData {
  readonly accounts: AccountWithBalance[];
  readonly funds: FundWithBalance[];
  readonly locations: Location[];
}

/**
 * Fetches what the recurring charge form chooses from.
 */
const getRecurringChargeFormData =
  async function (): Promise<RecurringChargeFormData> {
    const apiClient = await createApiClient();
    const [accounts, funds, locations] = await Promise.all([
      apiClient.GET("/accounts/with-balances"),
      apiClient.GET("/funds/with-balances"),
      apiClient.GET("/locations", { params: { query: { Limit: 500 } } }),
    ]);
    return {
      accounts: unwrapApiResponse(accounts, "Failed to fetch accounts").items,
      funds: unwrapApiResponse(funds, "Failed to fetch funds").items,
      locations: unwrapApiResponse(locations, "Failed to fetch locations")
        .items,
    };
  };

export default getRecurringChargeFormData;
