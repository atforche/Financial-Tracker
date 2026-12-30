import type { HTMLAttributes, Key } from "react";

/**
 * Props an Autocomplete gives each option it renders. React requires the key to be passed separately from the rest.
 */
type OptionProps = HTMLAttributes<HTMLLIElement> & { readonly key: Key };

export type { OptionProps };
