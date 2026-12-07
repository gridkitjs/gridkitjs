import type { LookupOption, OptionKey } from "@gridkitjs/forms-core";
import type { LookupDescription } from "./lookupBaseProps";
import { descriptionText } from "./lookupModel";

/** The id of description `index`'s text, which the code field is described by. */
export function descriptionId(controlId: string, index: number): string {
  return `${controlId}-description-${String(index)}`;
}

/**
 * A lookup's description fields: read-only texts of the chosen record,
 * blank while there is none or while typed text names another.
 */
export function LookupDescriptions<K extends OptionKey, R>({
  descriptions,
  option,
  controlId,
}: {
  readonly descriptions: readonly LookupDescription<K, R>[];
  /** The record they describe, or `null` to leave them blank. */
  readonly option: LookupOption<K, R> | null;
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
            {option === null ? "" : descriptionText(option, description)}
          </span>
        </div>
      ))}
    </div>
  );
}
