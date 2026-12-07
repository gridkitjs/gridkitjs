import type { LookupOption, OptionKey } from "@gridkitjs/forms-core";
import type { CSSProperties, ReactNode } from "react";
import { DisplayValue } from "../DisplayValue";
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
 * A lookup in display mode: the code (or several codes) as text, as a
 * document shows it, and the chosen record's descriptions.
 */
export function LookupDisplay<K extends OptionKey, R>({
  className,
  style,
  text,
  emptyText,
  descriptions,
  option,
  controlId,
  hiddenInputs,
}: {
  readonly className: string;
  readonly style: CSSProperties | undefined;
  readonly text: string;
  readonly emptyText: string;
  /** None to draw no description fields. */
  readonly descriptions: readonly LookupDescription<K, R>[];
  readonly option: LookupOption<K, R> | null;
  readonly controlId: string;
  readonly hiddenInputs: ReactNode;
}) {
  return (
    <div className={className} style={style}>
      <DisplayValue text={text} emptyText={emptyText} />
      {descriptions.length > 0 && option !== null && (
        <LookupDescriptions
          descriptions={descriptions}
          option={option}
          loading={null}
          controlId={controlId}
        />
      )}
      {hiddenInputs}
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
