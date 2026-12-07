import type { LookupOption, OptionKey } from "@gridkitjs/forms-core";
import type { ReactNode } from "react";
import { ChoicePopup } from "../choice/ChoicePopup";
import {
  ChoiceListPopup,
  type ChoiceListPopupProps,
} from "../choice/ChoiceListPopup";
import { ChoiceStatus, choiceStatus } from "../choice/ChoiceStatus";
import { classNames } from "../field/parts";
import { densityClass } from "../text/parts";
import type { LookupDropdownSlot } from "./lookupBaseProps";
import type { LookupDropdown as LookupDropdownState } from "./useLookupDropdown";

/** What a lookup's popup draws from: the suggestion list's props, and the dropdown that may replace it. */
export type LookupPopupProps<K extends OptionKey, R, F> = Omit<
  ChoiceListPopupProps<K, R, F>,
  "kind"
> & {
  readonly dropdown: LookupDropdownState<K, R>;
  readonly renderDropdown:
    ((slot: LookupDropdownSlot<K, R>) => ReactNode) | undefined;
};

/**
 * A lookup's dropdown: the suggestions' popup holding the app's content
 * (a grid of records) in place of the option list, with the list's status
 * lines under it. A failed load with nothing to show leaves its message
 * to the content, which offers the Retry.
 */
function LookupDropdown<K extends OptionKey, R, F>({
  setContent,
  onKeyDownCapture,
  children,
  popup,
  density,
  optionRows,
  catalog,
  minQueryLength,
  creation,
  query,
  strings,
  id,
}: Omit<LookupPopupProps<K, R, F>, "renderDropdown" | "dropdown"> &
  Pick<LookupDropdownState<K, R>, "setContent" | "onKeyDownCapture"> & {
    readonly children: ReactNode;
  }) {
  const { sourced } = catalog;
  const optionCount = optionRows.shownOptions.length;
  const status = choiceStatus<LookupOption<K, R>, F>({
    query,
    source: sourced ? catalog.state : null,
    minLength: sourced ? minQueryLength : 0,
    creation,
    optionCount,
    createRow: false,
    strings,
  });
  return (
    <ChoicePopup
      picker={popup}
      className={classNames(
        "gridkit-forms-lookup-dropdown",
        densityClass(density),
      )}
    >
      <div
        ref={setContent}
        id={id}
        className="gridkit-forms-lookup-dropdown-content"
        onKeyDownCapture={onKeyDownCapture}
      >
        {children}
      </div>
      <ChoiceStatus
        status={
          status?.kind === "error" && catalog.failed && optionCount === 0
            ? null
            : status
        }
        limitHint={null}
      />
    </ChoicePopup>
  );
}

/**
 * A lookup's popup: its suggestion list, or with `renderDropdown` the
 * dropdown whose content the app draws.
 */
export function LookupPopup<K extends OptionKey, R, F>({
  dropdown,
  renderDropdown,
  ...list
}: LookupPopupProps<K, R, F>) {
  return renderDropdown === undefined ? (
    <ChoiceListPopup {...list} kind="lookup" />
  ) : (
    <LookupDropdown
      {...list}
      setContent={dropdown.setContent}
      onKeyDownCapture={dropdown.onKeyDownCapture}
    >
      {renderDropdown(dropdown.slot)}
    </LookupDropdown>
  );
}
