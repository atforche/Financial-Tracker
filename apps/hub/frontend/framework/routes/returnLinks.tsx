import {
  type ReturnLabels,
  createReturnLinks,
} from "@shared/ui/view/ReturnLink";

/**
 * The launcher's pages a return link can lead back to, matched against the return path.
 */
const returnLabels: ReturnLabels = [
  [/^\/users(?:\?|$)/u, "Back to Users"],
  [/^\/activity(?:\?|$)/u, "Back to Activity"],
];

const { returnLink: ReturnLink } = createReturnLinks(returnLabels);

export default ReturnLink;
