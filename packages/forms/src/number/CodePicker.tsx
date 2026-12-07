import {
  DEFAULT_MATCH_FIELDS,
  type ChoiceOption,
  type DisabledOptions,
  type FormsMessages,
  type PartController,
  type PopupOpenChange,
} from "@gridkitjs/forms-core";
import type { ListboxChoice } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  type MouseEvent as ReactMouseEvent,
  type Ref,
  type RefCallback,
} from "react";
import { classNames } from "../field/parts";
import { setRef } from "../refs";
import type { Density } from "../settings";
import { ChevronDownIcon } from "../text/parts";
import { ChoiceListPopup } from "../choice/ChoiceListPopup";
import { useChoicePopup } from "../choice/useChoicePopup";
import type { ChoiceOptions } from "../choice/useChoiceOptions";
import { useChoiceAnnouncer, useChoiceCombobox } from "../choice/useCombobox";
import { useListActivation } from "../choice/useListActivation";
import { chooseRow, useOptionRows } from "../choice/useOptionRows";

const NO_LABELS: ReadonlyMap<string, never> = new Map<string, never>();

/** What a code picker draws from. */
export interface CodePickerProps<T> {
  /** The part of the field the picker chooses: a currency or a unit. */
  readonly part: PartController<string, Event>;
  readonly code: string | null;
  /** The options and their labels, local or from a source. */
  readonly catalog: ChoiceOptions<string, T, undefined>;
  /** The text the button shows for the chosen code, its option once known. */
  readonly buttonText: (
    code: string,
    option: ChoiceOption<string, T> | null,
  ) => string;
  /** The field's box, which the list opens under. */
  readonly anchor: HTMLElement | null;
  readonly id: string;
  readonly className: string;
  readonly labelledBy: string | undefined;
  readonly describedBy: string | undefined;
  readonly invalid: boolean;
  readonly interactive: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly density: Density;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  readonly disabledOptions: DisabledOptions;
  readonly onOpenChange: ((change: PopupOpenChange) => void) | undefined;
  readonly pickerRef: Ref<HTMLButtonElement> | undefined;
}

// Safari does not focus a button that is pressed; the list's keys and the
// field's commit on leaving both need focus on the button.
function focusOnPress(event: ReactMouseEvent<HTMLButtonElement>): void {
  if (event.button === 0) {
    event.preventDefault();
    event.currentTarget.focus();
  }
}

/**
 * The compact select inside an amount or quantity input's box: a
 * select-only combobox button showing the chosen code, and its list in a
 * popup under the whole box. It draws the units `Select` is made of, but
 * its value is a part of the input's field: a choice is that part's
 * change, with `source: "picker"`, and the input commits once focus
 * leaves it whole.
 */
export function CodePicker<T>({
  part,
  code,
  catalog,
  buttonText,
  anchor,
  id,
  className,
  labelledBy,
  describedBy,
  invalid,
  interactive,
  disabled,
  readOnly,
  density,
  locale,
  strings,
  disabledOptions,
  onOpenChange,
  pickerRef,
}: CodePickerProps<T>) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const buttonRef = useCallback<RefCallback<HTMLButtonElement>>(
    (element) => {
      setButton(element);
      const release = setRef(pickerRef, element);
      return () => {
        setButton(null);
        release?.();
      };
    },
    [pickerRef],
  );
  const [root, setRoot] = useState<HTMLSpanElement | null>(null);
  const { optionOf, resolveMissing, sourced } = catalog;
  const keys = useMemo(() => (code === null ? [] : [code]), [code]);
  useLayoutEffect(() => {
    resolveMissing(keys);
  }, [resolveMissing, keys]);

  const announcer = useChoiceAnnouncer(
    root,
    strings,
    catalog.failed ? catalog.state : null,
  );
  const list = useChoicePopup<ChoiceOption<string, T>>({
    enabled: interactive,
    onOpenChange,
    onHighlightChange: undefined,
    onOpening: (reason) => {
      activation.opened(reason);
      catalog.askAgain();
    },
    onOpened: () => {
      catalog.opened(false, "");
    },
    onClosed: () => {
      announcer()?.cancel();
      catalog.controller.close();
      dropList();
    },
  });
  const { popup, open } = list;
  useLayoutEffect(() => {
    popup.setAnchor(anchor);
  }, [popup, anchor]);

  const optionRows = useOptionRows<string, T>({
    listed: catalog.listed,
    query: "",
    match: "contains",
    matchFields: DEFAULT_MATCH_FIELDS,
    locale,
    sourced,
    chosenKeys: keys,
    limit: null,
    byLabel: NO_LABELS,
    canCreate: false,
    selectAll: null,
    retry: catalog.failed,
    strings,
    selectingAll: false,
    creating: false,
  });
  const activation = useListActivation({
    listbox: list.listbox,
    settled: !sourced
      ? ""
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    searchable: false,
    rows: optionRows.navigableRows,
    chosenRow: optionRows.chosenRow,
    typingHighlights: true,
    disabledOptions,
    resultCount: optionRows.shownOptions.length,
    announcer,
  });

  function onChoose(row: number, _picked: ListboxChoice, event: Event): void {
    chooseRow(optionRows, row, event, {
      selectAll: () => undefined,
      create: () => undefined,
      retry: catalog.controller.retry,
      option: (option, nativeEvent) => {
        if (optionRows.isDisabled(option)) {
          return;
        }
        part.change(option.value, {
          source: "picker",
          nativeEvent,
          input: null,
        });
        popup.close("picker");
      },
    });
  }

  const dropList = useChoiceCombobox({
    control: button,
    controller: part,
    enabled: !disabled,
    listbox: list.listbox,
    root,
    editable: false,
    multiple: false,
    drivesField: true,
    tabChooses: true,
    readOnly: !interactive,
    onOpenRequest: (reason, nativeEvent) => {
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey: undefined,
  });

  const listId = `${id}-list`;
  const status = code === null ? "known" : catalog.lookupOf(code);
  return (
    <span ref={setRoot} className={classNames(className, open && "is-open")}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        className="gridkit-forms-select-control"
        role="combobox"
        // The markup's starting point; the combobox keeps it current.
        aria-expanded={false}
        aria-haspopup="listbox"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-readonly={readOnly || undefined}
        aria-busy={status === "resolving" || undefined}
        disabled={disabled}
        onMouseDown={focusOnPress}
      >
        <span className="gridkit-forms-select-value">
          {code === null
            ? ""
            : status === "resolving"
              ? `${strings.loading}…`
              : buttonText(code, optionOf(code))}
        </span>
        <span className="gridkit-forms-select-chevron" aria-hidden="true">
          <ChevronDownIcon />
        </span>
      </button>
      <ChoiceListPopup
        kind="select"
        popup={popup}
        density={density}
        optionRows={optionRows}
        catalog={catalog}
        minQueryLength={0}
        creation={{ kind: "idle" }}
        limit={null}
        strings={strings}
        id={listId}
        query=""
        multiple={false}
        active={list.active}
        columns={undefined}
        renderOption={undefined}
        virtualize={undefined}
        locale={locale}
        disabledOptions={disabledOptions}
        typeahead
        aria-label={undefined}
        aria-labelledby={labelledBy}
        onListbox={list.setListbox}
        onActiveChange={list.onActiveChange}
        onChoose={onChoose}
      />
    </span>
  );
}
