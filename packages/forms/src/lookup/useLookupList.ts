import {
  addKeys,
  matchCodeIn,
  type CodeAnswer,
  type DisabledOptions,
  type LookupOption,
  type MatchMode,
  type OptionKey,
  type OptionMatcher,
  type PopupCloseReason,
  type PopupOpenReason,
} from "@gridkitjs/forms-core";
import type {
  ChoiceAnnouncer,
  ListboxActivation,
  ListboxChoice,
} from "@gridkitjs/forms-dom";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { COMMITTING_CLOSES } from "../choice/selectModel";
import type { ChoicePopupState } from "../choice/useChoicePopup";
import { useChoiceCombobox } from "../choice/useCombobox";
import {
  useCreateOption,
  useOptionsByLabel,
  type CreateHandler,
  type Creation,
} from "../choice/useCreateOption";
import { useListActivation } from "../choice/useListActivation";
import type { MultipleChoice } from "../choice/useMultipleChoice";
import {
  chooseRow,
  useOptionRows,
  type OptionRows,
} from "../choice/useOptionRows";
import { withRecent, type LookupShape } from "./lookupModel";
import type { LookupField } from "./useLookupField";

/** Whether `event` is the key `key`, pressed with no modifier but Shift. */
function isKey(event: Event | null, key: string): event is KeyboardEvent {
  return (
    event instanceof KeyboardEvent &&
    event.key === key &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  );
}

/** What `useLookupList` reads, on every render. */
export interface LookupListProps<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
> {
  readonly field: LookupField<K, R, F, V, D>;
  readonly shape: LookupShape<K, R, V, D>;
  readonly list: ChoicePopupState<LookupOption<K, R>>;
  readonly display: boolean;
  readonly interactive: boolean;
  readonly root: HTMLElement | null;
  readonly match: MatchMode | OptionMatcher<LookupOption<K, R>>;
  readonly matchFields: readonly string[];
  readonly disabledOptions: DisabledOptions;
  /** The most keys several values may hold, or `null`. */
  readonly limit: number | null;
  readonly announcer: () => ChoiceAnnouncer | null;
  /** Whether the last key down in the code box was Enter. */
  readonly enterPressed: () => boolean;
  /** Several values' ticks and chips. */
  readonly multi: MultipleChoice<K, R>;
  /** The lookup has a picker dialog, which F4 opens in place of the list. */
  readonly hasPicker: boolean;
  /** Recent values head the rows while the code is empty: not in a dropdown grid, which draws records and they keep none. */
  readonly listsRecent: boolean;
  /** Whether an element outside the root (the picker dialog) counts as inside the field. */
  readonly isInside: (element: Element) => boolean;
  /** The app's `onCreate`, which the "Create" row asks for a record. */
  readonly onCreate: CreateHandler<LookupOption<K, R>> | undefined;
}

/** What `useLookupList` gives the lookup. */
export interface LookupList<K extends OptionKey, R> {
  readonly optionRows: OptionRows<K, R>;
  /** A record the "Create" row asked for: awaited, or failed. */
  readonly creation: Creation;
  /** How the active row became active: Tab and Enter take only one the keys or the pointer moved to. */
  readonly activeBy: ListboxActivation | null;
  /** The popup is opening: where its active row starts. */
  readonly opening: (reason: PopupOpenReason) => void;
  /** The popup closed, with whether the value changed while it showed. */
  readonly closed: (reason: PopupCloseReason, changed: boolean) => void;
  /** A typed code was answered, or `null` for empty text: a record found closes the list. */
  readonly answered: (answer: CodeAnswer<LookupOption<K, R>> | null) => void;
  readonly onActiveChange: ChoicePopupState<
    LookupOption<K, R>
  >["onActiveChange"];
  readonly onChoose: (row: number, picked: ListboxChoice, event: Event) => void;
  /** Chooses a record from outside the list (the dropdown's grid): picked with one value, added to several. */
  readonly addRecord: (
    option: LookupOption<K, R>,
    nativeEvent: Event | null,
  ) => void;
}

/**
 * A lookup's suggestions: the rows of its records, where the active row
 * starts (the one record whose code is typed, which Enter reads rather
 * than picks), what choosing a row does, and the combobox on the code
 * box. Enter on a code several records have, or only partly match, opens
 * them to choose from. With `onCreate`, a "Create" row follows text no
 * loaded record's code matches.
 *
 * A creation still awaited outlives the list closing, since the app may
 * be showing a form of its own to make the record; a failure shown is
 * dropped as the list closes.
 */
export function useLookupList<K extends OptionKey, R, F, V, D extends object>({
  field,
  shape,
  list,
  display,
  interactive,
  root,
  match,
  matchFields,
  disabledOptions,
  limit,
  announcer,
  enterPressed,
  multi,
  hasPicker,
  listsRecent,
  isInside,
  onCreate,
}: LookupListProps<K, R, F, V, D>): LookupList<K, R> {
  const { multiple } = shape;
  const { choice, catalog, search, chosenKeys, locale, resolver } = field;
  const { controller: sourceController, sourced, listed } = catalog;
  const { controller, control, strings } = choice;
  const { popup, listbox } = list;
  const [activeBy, setActiveBy] = useState<ListboxActivation | null>(null);
  // A code a loaded record has creates nothing.
  const byCode = useOptionsByLabel(listed, locale, onCreate !== undefined);
  const emptyCode = (multiple ? search.query : choice.text).trim() === "";
  const suggested = useMemo(
    () =>
      emptyCode && listsRecent
        ? withRecent(
            listed,
            field.recent,
            strings.lookupRecent,
            multiple ? chosenKeys : [],
          )
        : listed,
    [
      emptyCode,
      listsRecent,
      listed,
      field.recent,
      strings,
      multiple,
      chosenKeys,
    ],
  );

  /**
   * A record chosen whole, not from a row of the list: known from now on,
   * and picked with one value, or added to several, the typed text
   * cleared.
   */
  function addRecord(
    option: LookupOption<K, R>,
    nativeEvent: Event | null,
  ): void {
    sourceController.getCache().addOptions([option]);
    if (!multiple) {
      pickOne(option, nativeEvent);
      return;
    }
    const held = shape.keys(controller.getState().value);
    multi.changeKeys(
      addKeys(held, [option.value], limit),
      "picker",
      nativeEvent,
    );
    search.setTyped("", "picker", nativeEvent);
  }

  /** A record the app made from the typed text. */
  const creator = useCreateOption<LookupOption<K, R>>(onCreate, addRecord);

  const optionRows = useOptionRows<K, R>({
    listed: suggested,
    query: search.query,
    match,
    matchFields,
    locale,
    sourced,
    chosenKeys,
    limit,
    byLabel: byCode,
    canCreate: onCreate !== undefined,
    selectAll: null,
    retry: catalog.failed,
    strings,
    selectingAll: false,
    creating: creator.creation.kind === "waiting",
  });
  const { rows, shownOptions, isDisabled } = optionRows;

  /** The row of the one record whose code is `query`, which Enter takes at once. */
  function exactRow(query: string): number | null {
    const found = matchCodeIn(shownOptions, query, locale);
    if (found.kind !== "exact" || isDisabled(found.option)) {
      return null;
    }
    const row = rows.findIndex(
      (shown) => shown.kind === "option" && shown.option === found.option,
    );
    return row === -1 ? null : row;
  }

  const activation = useListActivation({
    listbox,
    // What the list has settled on: its query, once a source answered it.
    settled: !sourced
      ? search.query
      : catalog.state.kind === "loaded"
        ? catalog.state.query.text
        : null,
    searchable: true,
    rows: optionRows.navigableRows,
    chosenRow: optionRows.chosenRow,
    typingHighlights: true,
    typingRow: exactRow,
    disabledOptions,
    resultCount: shownOptions.length,
    announcer,
  });

  // Enter on a code several records have, or only partly match, lists
  // them, so the user picks one.
  const latestOpen = useRef(popup.open);
  useLayoutEffect(() => {
    latestOpen.current = popup.open;
  });
  useEffect(
    () =>
      resolver.subscribe(() => {
        const answer = resolver.getState();
        if (
          answer.kind === "resolved" &&
          (answer.match.kind === "several" ||
            answer.match.kind === "partial") &&
          enterPressed() &&
          control !== null &&
          control.ownerDocument.activeElement === control
        ) {
          latestOpen.current("keyboard");
        }
      }),
    [resolver, control, enterPressed],
  );

  /** A record chosen from the list with one value: picked, and the list closed. */
  function pickOne(
    option: LookupOption<K, R>,
    nativeEvent: Event | null,
  ): void {
    // A Tab that chooses is the commit: the one that follows commits nothing more.
    choice.pick(
      shape.fromKeys([option.value]),
      isKey(nativeEvent, "Tab") ? "tab" : "picker",
      nativeEvent,
    );
    popup.close("picker");
  }

  function onChoose(row: number, picked: ListboxChoice, event: Event): void {
    chooseRow(optionRows, row, event, {
      selectAll: () => undefined,
      create: creator.create,
      retry: sourceController.retry,
      option: (option, nativeEvent) => {
        const disabled = isDisabled(option);
        if (multiple) {
          multi.chooseOption(
            {
              rows,
              row,
              option,
              picked,
              disabled,
              shown: shownOptions,
              pagedMore: catalog.pagedMore,
            },
            nativeEvent,
          );
          // The query found the record; left in the box, it would be
          // read as a code on leaving.
          search.setTyped("", "picker", nativeEvent);
          return;
        }
        if (disabled) {
          return;
        }
        // A record typing made active was never chosen: Enter reads the
        // code, which it matches exactly.
        if (isKey(nativeEvent, "Enter") && activeBy === "typing") {
          controller.commit("enter", nativeEvent);
          return;
        }
        pickOne(option, nativeEvent);
      },
    });
  }

  const dropList = useChoiceCombobox({
    control,
    controller,
    enabled: !display,
    listbox,
    root,
    editable: true,
    multiple,
    drivesField: multiple,
    tabChooses: activeBy === "keyboard",
    readOnly: !interactive,
    openOnF4: !hasPicker,
    isInside,
    onOpenRequest: (reason, nativeEvent) => {
      // A press on the code places the caret; typing opens the list only
      // once there is text to search for.
      if (
        nativeEvent instanceof MouseEvent ||
        (reason === "typing" && search.current().trim() === "")
      ) {
        return;
      }
      activation.request(reason, nativeEvent);
      popup.open(reason);
    },
    onClose: popup.close,
    onChipKey:
      multi.chips.length > 0 && interactive ? multi.chipKey : undefined,
  });

  return {
    optionRows,
    creation: creator.creation,
    activeBy,
    opening: activation.opened,
    // Closing keeps the typed text, which a commit reads.
    closed: (reason, changed) => {
      announcer()?.cancel();
      if (creator.creation.kind === "failed") {
        creator.cancel();
      }
      sourceController.close();
      setActiveBy(null);
      dropList();
      if (multiple && changed && COMMITTING_CLOSES.has(reason)) {
        controller.commit("picker", null);
      }
    },
    answered: (answer) => {
      const found = answer?.kind === "resolved" ? answer.match : null;
      if (answer !== null && found?.kind !== "exact") {
        return;
      }
      if (found?.kind === "exact") {
        announcer()?.announce(
          strings.lookupChosen(
            found.option.label,
            found.option.description ?? "",
          ),
        );
      }
      if (list.isOpen()) {
        popup.close("picker");
      }
    },
    onActiveChange: (row, option, by) => {
      setActiveBy(row === null ? null : by);
      list.onActiveChange(row, option, by);
    },
    onChoose,
    addRecord,
  };
}
