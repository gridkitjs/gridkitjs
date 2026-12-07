import type { LookupOption, OptionKey } from "@gridkitjs/forms-core";
import type { Chip } from "../choice/ChipList";
import type { LookupDescription } from "./lookupBaseProps";
import { descriptionText } from "./lookupModel";

/** The id of description `index`'s text, which the code field is described by. */
function descriptionId(controlId: string, index: number): string {
  return `${controlId}-description-${String(index)}`;
}

/** The ids of the texts of `descriptions`, in order. */
export function descriptionIds(
  controlId: string,
  descriptions: readonly unknown[],
): string[] {
  return descriptions.map((_, index) => descriptionId(controlId, index));
}

/**
 * A lookup's description fields: read-only texts of the chosen record,
 * blank while there is none or while typed text names another. While the
 * record is loading, the first says so.
 */
export function LookupDescriptions<K extends OptionKey, R>({
  descriptions,
  option,
  loading,
  controlId,
}: {
  readonly descriptions: readonly LookupDescription<K, R>[];
  /** The record they describe, or `null` to leave them blank. */
  readonly option: LookupOption<K, R> | null;
  /** The text the first shows while the record loads, else `null`. */
  readonly loading: string | null;
  readonly controlId: string;
}) {
  return (
    <div className="gridkit-forms-lookup-descriptions">
      {descriptions.map((description, index) => (
        <div
          key={description.id}
          className="gridkit-forms-lookup-description"
          style={
            description.width === undefined
              ? undefined
              : { flex: `0 1 ${description.width}` }
          }
        >
          <span className="gridkit-forms-lookup-description-label">
            {description.label}
          </span>
          <span
            id={descriptionId(controlId, index)}
            className="gridkit-forms-lookup-description-value"
          >
            {option === null
              ? index === 0
                ? loading
                : null
              : descriptionText(option, description)}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Several values' chips with each record's description after its code,
 * muted; `chips` are in the order of `keys`.
 */
export function lookupChips<K extends OptionKey, R>(
  chips: readonly Chip[],
  keys: readonly K[],
  optionOf: (key: K) => LookupOption<K, R> | null,
): readonly Chip[] {
  return chips.map((chip, index) => {
    const key = keys[index];
    const description =
      key === undefined ? undefined : optionOf(key)?.description;
    return description === undefined || description === ""
      ? chip
      : {
          ...chip,
          description: (
            <span className="gridkit-forms-lookup-chip-description">
              {description}
            </span>
          ),
        };
  });
}
