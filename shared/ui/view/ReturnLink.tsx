import ArrowBack from "@mui/icons-material/ArrowBack";
import { Button } from "@mui/material";
import type { JSX } from "react";
import Link from "next/link";
import type { Route } from "next";

/**
 * The pages an app's return links can lead back to: a pattern for each page's path, and the link's label.
 */
type ReturnLabels = readonly (readonly [RegExp, string])[];

/**
 * Checks whether a return URL is a path within the app, so it can't send the user to another site.
 */
const isInternalUrl = function (
  returnUrl: string | readonly string[] | null | undefined,
): returnUrl is string {
  return (
    typeof returnUrl === "string" &&
    returnUrl.startsWith("/") &&
    !returnUrl.startsWith("//") &&
    !returnUrl.includes("\\")
  );
};

/**
 * A link back to a page, with its label.
 */
interface ReturnLinkTarget {
  readonly href: string;
  readonly label: string;
}

/**
 * Props for an app's ReturnLink component.
 */
interface ReturnLinkProps {
  readonly returnUrl: string | readonly string[] | undefined;
  readonly fallback?: { readonly href: Route; readonly label: string };
}

/**
 * An app's return links, made by createReturnLinks.
 */
interface ReturnLinks {
  /**
   * Shows a link back to the page that sent the user here, or else the fallback.
   */
  readonly returnLink: (props: ReturnLinkProps) => JSX.Element | null;

  /**
   * Gets the link back to a URL, or null when it is not one of the app's pages that a return link supports.
   */
  readonly getReturnLinkTarget: (
    returnUrl: string | readonly string[] | null | undefined,
  ) => ReturnLinkTarget | null;
}

/**
 * Shows a link back to a page, with its label.
 */
const BackLink = function ({
  link,
}: {
  readonly link: ReturnLinkTarget;
}): JSX.Element {
  return (
    <Link
      href={link.href}
      style={{ alignSelf: "flex-start", textDecoration: "none" }}
    >
      <Button component="span" startIcon={<ArrowBack />}>
        {link.label}
      </Button>
    </Link>
  );
};

/**
 * Creates an app's return links from the pages they can lead back to. Each app calls it once with its own routes and
 * labels, and its pages use what it returns, with the component renamed to ReturnLink.
 */
const createReturnLinks = function (labels: ReturnLabels): ReturnLinks {
  /**
   * Gets the link back to the provided URL, or null when the URL is not a page within the app that a return link
   * supports.
   */
  const getReturnLinkTarget = function (
    returnUrl: string | readonly string[] | null | undefined,
  ): ReturnLinkTarget | null {
    if (!isInternalUrl(returnUrl)) {
      return null;
    }
    const label = labels.find(([pattern]) => pattern.test(returnUrl))?.[1];
    return label === undefined ? null : { href: returnUrl, label };
  };

  /**
   * Shows a link back to the page that sent the user here, when that page is one a return link supports, or else the
   * fallback link when one is provided.
   */
  const ReturnLink = function ({
    returnUrl,
    fallback,
  }: ReturnLinkProps): JSX.Element | null {
    const link = getReturnLinkTarget(returnUrl) ?? fallback ?? null;
    return link === null ? null : <BackLink link={link} />;
  };

  return { returnLink: ReturnLink, getReturnLinkTarget };
};

export { BackLink, createReturnLinks, isInternalUrl };
export type { ReturnLabels, ReturnLinkTarget };
