import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@shared/ui/forms/ComboBoxEntryField";
import type { Location, LocationDraft } from "@/locations/types";
import type { Account } from "@/accounts/types";
import type { JSX } from "react";
import createNewLocationOption from "@/locations/createNewLocationOption";

/**
 * What can be chosen instead when there is no real account or location.
 */
interface BuiltInChoice<BuiltIn extends string> {
  readonly value: BuiltIn;
  readonly label: string;
}

/**
 * What the user can choose: an account, a location, a new location with the name that they entered, or a built-in choice.
 */
type AccountOrLocationOption<BuiltIn extends string> =
  | { readonly kind: "account"; readonly account: Account }
  | { readonly kind: "location"; readonly location: Location }
  | { readonly kind: "new-location"; readonly name: string }
  | { readonly kind: "built-in"; readonly choice: BuiltInChoice<BuiltIn> };

/**
 * Props for the AccountOrLocationEntryField component.
 */
interface AccountOrLocationEntryFieldProps<BuiltIn extends string> {
  readonly label: string;
  readonly accounts: readonly Account[];
  readonly locations: readonly Location[];
  readonly account: Account | null;
  readonly location: LocationDraft | null;
  readonly builtInChoices?: readonly BuiltInChoice<BuiltIn>[];
  readonly builtInChoice?: BuiltIn | null;

  /**
   * Changes all of them, since choosing one clears the others.
   */
  readonly onChange: (
    account: Account | null,
    location: LocationDraft | null,
    builtInChoice: BuiltIn | null,
  ) => void;
  readonly autoFocus?: boolean;
}

/**
 * Lets the user choose one of the accounts, locations, or built-in choices, or add a new location.
 */
const AccountOrLocationEntryField = function <BuiltIn extends string = never>({
  label,
  accounts,
  locations,
  account,
  location,
  builtInChoices,
  builtInChoice = null,
  onChange,
  autoFocus = false,
}: AccountOrLocationEntryFieldProps<BuiltIn>): JSX.Element {
  const toAccountOption = (
    candidate: Account,
  ): ComboBoxOption<AccountOrLocationOption<BuiltIn>> => ({
    label: candidate.name,
    secondaryLabel: "Account",
    value: { kind: "account", account: candidate },
  });
  const toLocationOption = (
    candidate: Location,
  ): ComboBoxOption<AccountOrLocationOption<BuiltIn>> => ({
    label: candidate.name,
    secondaryLabel: "Location",
    value: { kind: "location", location: candidate },
  });
  const builtInOptions = (builtInChoices ?? []).map(
    (choice): ComboBoxOption<AccountOrLocationOption<BuiltIn>> => ({
      label: choice.label,
      value: { kind: "built-in", choice },
    }),
  );
  const savedLocation = locations.find(({ id }) => id === location?.id);
  const selected =
    account !== null
      ? toAccountOption(account)
      : savedLocation !== undefined
        ? toLocationOption(savedLocation)
        : location === null
          ? (builtInOptions.find(
              ({ value }) =>
                value?.kind === "built-in" &&
                value.choice.value === builtInChoice,
            ) ?? null)
          : {
              label: location.name,
              value: { kind: "new-location", name: location.name } as const,
            };

  return (
    <ComboBoxEntryField<AccountOrLocationOption<BuiltIn>>
      label={label}
      options={[
        ...builtInOptions,
        ...accounts.map(toAccountOption),
        ...[...locations]
          .sort((left, right) => left.name.localeCompare(right.name))
          .map(toLocationOption),
      ]}
      value={selected}
      autoFocus={autoFocus}
      setValue={(option): void => {
        const choice = option?.value ?? null;
        onChange(
          choice?.kind === "account" ? choice.account : null,
          choice?.kind === "location"
            ? { id: choice.location.id, name: choice.location.name }
            : choice?.kind === "new-location"
              ? { id: null, name: choice.name }
              : null,
          choice?.kind === "built-in" ? choice.choice.value : null,
        );
      }}
      createOption={(inputValue) =>
        createNewLocationOption(inputValue, locations, (name) => ({
          kind: "new-location",
          name,
        }))
      }
      isOptionEqualToValue={(left, right) =>
        left.value?.kind === right.value?.kind &&
        (left.value?.kind === "account"
          ? right.value?.kind === "account" &&
            left.value.account.id === right.value.account.id
          : left.value?.kind === "location"
            ? right.value?.kind === "location" &&
              left.value.location.id === right.value.location.id
            : left.label === right.label)
      }
    />
  );
};

export default AccountOrLocationEntryField;
