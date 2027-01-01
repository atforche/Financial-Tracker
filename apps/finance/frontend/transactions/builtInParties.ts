import { BuiltInPartyModel as BuiltInParty } from "@/framework/data/api";

const builtInPartyLabels: Record<BuiltInParty, string> = {
  [BuiltInParty.InterestOrDividends]: "Interest or dividends",
  [BuiltInParty.CashBack]: "Cash back",
  [BuiltInParty.Gift]: "Gift",
  [BuiltInParty.Fees]: "Fees",
};

/**
 * What money can come from when there is no real account or location to choose.
 */
const builtInSources: readonly BuiltInParty[] = [
  BuiltInParty.InterestOrDividends,
  BuiltInParty.CashBack,
  BuiltInParty.Gift,
];

/**
 * What money can go to when there is no real account or location to choose.
 */
const builtInDestinations: readonly BuiltInParty[] = [BuiltInParty.Fees];

/**
 * Gets the name to display for a built-in party.
 */
const getBuiltInPartyLabel = function (party: BuiltInParty): string {
  return builtInPartyLabels[party];
};

export {
  BuiltInParty,
  builtInDestinations,
  builtInSources,
  getBuiltInPartyLabel,
};
