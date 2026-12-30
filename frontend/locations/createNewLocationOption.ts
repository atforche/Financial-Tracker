import type { ComboBoxOption } from "@/framework/forms/ComboBoxEntryField";
import type { Location } from "@/locations/types";

/**
 * Creates the option to add the entered text as a new location, or null when it is blank or already a location.
 */
const createNewLocationOption = function <Value>(
  inputValue: string,
  locations: readonly Location[],
  createValue: (name: string) => Value,
): ComboBoxOption<Value> | null {
  const name = inputValue.trim();
  const exists = locations.some(
    (location) =>
      location.name.localeCompare(name, undefined, {
        sensitivity: "accent",
      }) === 0,
  );
  return name === "" || exists
    ? null
    : { label: `Add new location "${name}"`, value: createValue(name) };
};

export default createNewLocationOption;
