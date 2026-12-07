import {
  flattenOptions,
  type ChoiceOption,
  type FormsMessages,
  type OptionKey,
} from "@gridkitjs/forms-core";
import type { ListboxActivation } from "@gridkitjs/forms-dom";
import { useMemo } from "react";
import { classNames } from "../field/parts";
import type { PickerPopup } from "../picker/usePickerPopup";
import type { Density } from "../settings";
import { densityClass } from "../text/parts";
import { ChoicePopup } from "./ChoicePopup";
import { ChoiceStatus, choiceStatus } from "./ChoiceStatus";
import { VIRTUALIZE_ABOVE } from "./selectModel";
import { OptionList, type OptionListProps } from "./OptionList";
import type { ChoiceOptions } from "./useChoiceOptions";
import type { Creation } from "./useCreateOption";
import type { OptionRows } from "./useOptionRows";

/** What a choice input's popup draws from: the list's own props, and where its rows and source stand. */
export type ChoiceListPopupProps<K extends OptionKey, T, F> = Omit<
  OptionListProps<ChoiceOption<K, T>>,
  | "rows"
  | "matches"
  | "isSelected"
  | "isDisabled"
  | "describeAction"
  | "stale"
  | "busy"
  | "setSize"
  | "onNearEnd"
  | "onActiveChange"
  | "virtualize"
> & {
  /** Draws only the rows in view; by default with a source or a long list. */
  readonly virtualize: boolean | undefined;
  /** Whose popup it is: its class is `gridkit-forms-${kind}-popup`. */
  readonly kind: "select" | "autocomplete" | "tag-input" | "lookup";
  readonly popup: PickerPopup;
  readonly density: Density;
  readonly optionRows: OptionRows<K, T>;
  readonly catalog: ChoiceOptions<K, T, F>;
  /** The source's `minQueryLength`. */
  readonly minQueryLength: number;
  readonly creation: Creation;
  /** The most keys the value may hold, or `null`. */
  readonly limit: number | null;
  readonly strings: FormsMessages;
  /** The active row moved, onto `option` or a row that is not one. */
  readonly onActiveChange: (
    row: number | null,
    option: ChoiceOption<K, T> | null,
    by: ListboxActivation,
  ) => void;
};

/**
 * A choice input's popup: its option list, the source's next page asked
 * for as the list nears its end, and the status lines under it.
 */
export function ChoiceListPopup<K extends OptionKey, T, F>({
  kind,
  popup,
  density,
  optionRows,
  catalog,
  minQueryLength,
  creation,
  limit,
  strings,
  onActiveChange,
  virtualize,
  ...list
}: ChoiceListPopupProps<K, T, F>) {
  const { rows, shownOptions } = optionRows;
  const { sourced, loaded, pagedMore, listed } = catalog;
  const allRowCount = useMemo(
    () => (sourced ? 0 : flattenOptions(listed).length),
    [sourced, listed],
  );
  const optionCount = shownOptions.length;
  return (
    <ChoicePopup
      picker={popup}
      className={classNames(
        `gridkit-forms-${kind}-popup`,
        densityClass(density),
      )}
    >
      <OptionList
        {...list}
        virtualize={virtualize ?? (sourced || allRowCount > VIRTUALIZE_ABOVE)}
        rows={rows}
        matches={optionRows.matches}
        isSelected={optionRows.isSelected}
        isDisabled={optionRows.isDisabled}
        describeAction={optionRows.describeAction}
        stale={(catalog.busy || catalog.failed) && loaded !== null}
        busy={catalog.busy}
        setSize={
          sourced ? (loaded?.total ?? (pagedMore ? -1 : optionCount)) : null
        }
        onNearEnd={
          pagedMore
            ? () => {
                catalog.controller.loadMore();
              }
            : undefined
        }
        onActiveChange={(row, by) => {
          const shown = row === null ? undefined : rows[row];
          onActiveChange(
            row,
            shown?.kind === "option" ? shown.option : null,
            by,
          );
        }}
      />
      <ChoiceStatus
        status={choiceStatus({
          query: list.query,
          source: sourced ? catalog.state : null,
          minLength: sourced ? minQueryLength : 0,
          creation,
          optionCount,
          createRow: optionRows.createText !== null,
          strings,
        })}
        limitHint={
          optionRows.atLimit && limit !== null
            ? strings.maxChoicesReached(limit)
            : null
        }
      />
    </ChoicePopup>
  );
}
