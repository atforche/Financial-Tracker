import {
  ComboBoxEntryField,
  type ComboBoxOption,
} from "@/framework/forms/ComboBoxEntryField";
import type { Location, LocationDraft } from "@/locations/types";
import type { Account } from "@/accounts/types";
import type { JSX } from "react";
import createNewLocationOption from "@/locations/createNewLocationOption";

/**
 * What the user can choose: an account, a location, or a new location with the name that they entered.
 */
type AccountOrLocationOption =
  | { readonly kind: "account"; readonly account: Account }
  | { readonly kind: "location"; readonly location: Location }
  | { readonly kind: "new-location"; readonly name: string };

/**
 * Props for the AccountOrLocationEntryField component.
 */
interface AccountOrLocationEntryFieldProps {
  readonly label: string;
  readonly accounts: readonly Account[];
  readonly locations: readonly Location[];
  readonly account: Account | null;
  readonly location: LocationDraft | null;

  /**
   * Changes both, since choosing one clears the other.
   */
  readonly onChange: (
    account: Account | null,
    location: LocationDraft | null,
  ) => void;
  readonly autoFocus?: boolean;
}

/**
 * Lets the user choose one of the accounts or locations, or add a new location.
 */
const AccountOrLocationEntryField = function ({
  label,
  accounts,
  locations,
  account,
  location,
  onChange,
  autoFocus = false,
}: AccountOrLocationEntryFieldProps): JSX.Element {
  const toAccountOption = (
    candidate: Account,
  ): ComboBoxOption<AccountOrLocationOption> => ({
    label: candidate.name,
    secondaryLabel: "Account",
    value: { kind: "account", account: candidate },
  });
  const toLocationOption = (
    candidate: Location,
  ): ComboBoxOption<AccountOrLocationOption> => ({
    label: candidate.name,
    secondaryLabel: "Location",
    value: { kind: "location", location: candidate },
  });
  const savedLocation = locations.find(({ id }) => id === location?.id);
  const selected =
    account !== null
      ? toAccountOption(account)
      : savedLocation !== undefined
        ? toLocationOption(savedLocation)
        : location === null
          ? null
          : {
              label: location.name,
              value: { kind: "new-location", name: location.name } as const,
            };

  return (
    <ComboBoxEntryField<AccountOrLocationOption>
      label={label}
      options={[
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
