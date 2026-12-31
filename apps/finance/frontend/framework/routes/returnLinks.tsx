import {
  type ReturnLabels,
  createReturnLinks,
} from "@shared/ui/view/ReturnLink";

/**
 * The finance pages a return link can lead back to, matched against the return path.
 */
const returnLabels: ReturnLabels = [
  [/^\/(?:\?|$)/u, "Back to Overview"],
  [/^\/transactions\/workspace(?:\?|$)/u, "Back to Transactions"],
  [/^\/transactions\/workspace\/[0-9a-f-]{36}(?:\?|$)/u, "Back to Transaction"],
  [
    /^\/(?:accounting-periods|accounts|funds)\/trends(?:\?|$)/u,
    "Back to Trends",
  ],
  [
    /^\/accounting-periods\/workspace\/[^/?#]+\/expected-income-sources\/[^/?#]+(?:\?|$)/u,
    "Back to Expected Income Source",
  ],
  [
    /^\/accounting-periods\/workspace\/[^/?#]+\/(?:accounts|funds)\/[^/?#]+(?:\?|$)/u,
    "Back to Accounting Period",
  ],
  [
    /^\/accounting-periods\/workspace\/[^/?#]+(?:\?|$)/u,
    "Back to Accounting Period",
  ],
  [/^\/locations(?:\?|$)/u, "Back to Locations"],
  [/^\/locations\/[^/?#]+(?:\?|$)/u, "Back to Location"],
  [/^\/recurring-charges\/[^/?#]+(?:\?|$)/u, "Back to Recurring Charge"],
  [/^\/accounts\/workspace\/[^/?#]+(?:\?|$)/u, "Back to Account Details"],
  [/^\/funds\/workspace\/[^/?#]+(?:\?|$)/u, "Back to Fund Details"],
];

const { returnLink: ReturnLink, getReturnLinkTarget } =
  createReturnLinks(returnLabels);

export { getReturnLinkTarget };
export default ReturnLink;
