import {
  keyText,
  sameKey,
  type FormsMessages,
  type KeyLookup,
  type LookupOption,
  type OptionKey,
} from "@gridkitjs/forms-core";
import {
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { ChipList, type Chip } from "../choice/ChipList";
import { FieldContext } from "../field/fieldContext";
import { classNames } from "../field/parts";
import { FormContext } from "../form/formContext";
import type { Density } from "../settings";
import { densityClass, keepFocus, SearchIcon } from "../text/parts";
import { TextInput } from "../text/TextInput";
import type {
  LookupBasePicker,
  LookupPickerSlot,
  PickerSearchSlot,
} from "./lookupBaseProps";
import type { LookupPickerState } from "./useLookupPicker";

/**
 * A press on a dialog button: WebKit focuses no button it clicks, so the
 * button takes focus itself, and the press does not move it first.
 */
function pressButton(event: ReactMouseEvent<HTMLButtonElement>): void {
  keepFocus(event);
  event.currentTarget.focus();
}

/** Whether `event` is Ctrl+Enter (Cmd+Enter on a Mac), which chooses. */
function isChooseKey(event: ReactKeyboardEvent): boolean {
  return (
    event.key === "Enter" &&
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey
  );
}

/**
 * The button at the end of a lookup's box that opens its picker dialog.
 * It is not a Tab stop: F4 in the code field opens the dialog too, as
 * the field's `aria-keyshortcuts` says. A press leaves focus in the
 * field, so it does not blur.
 */
export function LookupPickerButton({
  open,
  dialogId,
  label,
  disabled,
  onOpen,
}: {
  readonly open: boolean;
  readonly dialogId: string;
  readonly label: string;
  readonly disabled: boolean;
  readonly onOpen: () => void;
}) {
  return (
    <button
      type="button"
      className={classNames(
        "gridkit-forms-picker-button",
        "gridkit-forms-lookup-button",
        open && "is-open",
      )}
      tabIndex={-1}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? dialogId : undefined}
      disabled={disabled}
      onMouseDown={keepFocus}
      onClick={onOpen}
    >
      <SearchIcon />
    </button>
  );
}

/** What the picker dialog draws from. */
export interface LookupPickerDialogProps<K extends OptionKey, R, F> {
  readonly picker: LookupBasePicker<K, R, F>;
  readonly state: LookupPickerState<K, R>;
  readonly id: string;
  readonly title: string;
  readonly filters: F;
  readonly density: Density;
  readonly strings: FormsMessages;
  /** The most records several values may hold, or `null`. */
  readonly limit: number | null;
  readonly optionOf: (key: K) => LookupOption<K, R> | null;
  readonly lookupOf: (key: K) => KeyLookup<LookupOption<K, R>>["kind"];
}

/**
 * A lookup's picker dialog, portalled into `document.body` over a
 * backdrop while it is open, in the field's colour scheme and `dir`: its
 * title, the search fields (or the app's own search area), the content
 * the app draws to choose from, with several values the strip of records
 * chosen, and New (with `onCreate`), Cancel and Choose. `useLookupPicker`
 * attaches it.
 *
 * It sits outside the field's `Form` and `Field`, so its search fields
 * are neither part of the form nor taken for the field's control.
 */
export function LookupPickerDialog<K extends OptionKey, R, F>({
  picker,
  state: dialog,
  id,
  title,
  filters,
  density,
  strings,
  limit,
  optionOf,
  lookupOf,
}: LookupPickerDialogProps<K, R, F>) {
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const {
    state,
    scope,
    dispatch,
    setPanel,
    searchFields,
    searchSubmits,
    submitSearch,
    setContentHandle,
    focusContent,
    creation,
    create,
  } = dialog;
  if (state.kind !== "open" || scope === null) {
    return null;
  }
  const { multiple, keys, search } = state;
  const titleId = `${id}-title`;
  const known = (key: K): LookupOption<K, R> | null =>
    state.options.find((option) => sameKey(option.value, key)) ?? optionOf(key);
  const tooMany = limit !== null && keys.length > limit;
  const canChoose = multiple ? !tooMany : keys.length > 0;
  const creating = creation.kind === "waiting";
  const message =
    creation.kind === "failed"
      ? strings.createFailed(creation.text)
      : tooMany
        ? strings.tooManyChoices(limit)
        : null;

  const searchSlot: PickerSearchSlot = {
    values: search,
    set: (field, text) => {
      dispatch({ type: "search", id: field, text });
    },
    submit: submitSearch,
  };
  const slot: LookupPickerSlot<K, R, F> = {
    multiple,
    search,
    searchSubmits: searchSubmits,
    filters,
    keys,
    select: (options, intent) => {
      dispatch({ type: intent === "replace" ? "select" : "toggle", options });
    },
    remove: (removed) => {
      dispatch({ type: "remove", keys: removed });
    },
    choose: (options, nativeEvent) => {
      if (options !== undefined || canChoose) {
        dispatch({ type: "choose", options }, nativeEvent ?? null);
      }
    },
    labelId: titleId,
    strings,
    locale: dialog.locale,
    scheme: scope.scheme,
    setHandle: setContentHandle,
  };

  const chips: readonly Chip[] = keys.map((key) => {
    const option = known(key);
    const status = option === null ? lookupOf(key) : "known";
    return {
      id: keyText(key),
      label:
        status === "resolving"
          ? `${strings.loading}…`
          : (option?.label ?? keyText(key)),
      lookup: status,
      removable: true,
      description:
        option?.description === undefined ||
        option.description === "" ? undefined : (
          <span className="gridkit-forms-lookup-chip-description">
            {option.description}
          </span>
        ),
    };
  });

  /**
   * Keys in a search field: Enter searches now, ↓ goes to the content's
   * first row. A key a control there took for itself (↓ opening a
   * select's list) is left to it.
   */
  function onSearchKeyDown(event: ReactKeyboardEvent): void {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      submitSearch();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      focusContent(content);
    }
  }

  return createPortal(
    // Outside the field's form and field: the search inputs are the dialog's own.
    <FormContext value={null}>
      <FieldContext value={null}>
        <div
          className={classNames(
            "gridkit-forms-lookup-backdrop",
            scope.scheme !== null && `is-${scope.scheme}`,
          )}
        />
        <div
          ref={setPanel}
          id={id}
          className={classNames(
            "gridkit-forms-lookup-dialog",
            densityClass(density),
            scope.scheme !== null && `is-${scope.scheme}`,
          )}
          dir={scope.direction}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onKeyDown={(event) => {
            if (isChooseKey(event) && canChoose) {
              event.preventDefault();
              dispatch({ type: "choose" }, event.nativeEvent);
            }
          }}
        >
          <div className="gridkit-forms-lookup-dialog-header">
            <h2 id={titleId} className="gridkit-forms-lookup-dialog-title">
              {title}
            </h2>
          </div>
          <div
            className="gridkit-forms-lookup-search"
            onKeyDown={onSearchKeyDown}
          >
            {picker.renderSearch !== undefined
              ? picker.renderSearch(searchSlot)
              : searchFields.map((field) => (
                  <TextInput
                    key={field.id}
                    label={field.label}
                    placeholder={field.placeholder}
                    defaultValue={search[field.id] ?? ""}
                    selectOnFocus
                    density={density}
                    onInput={(event) => {
                      searchSlot.set(field.id, event.text);
                    }}
                  />
                ))}
          </div>
          <div ref={setContent} className="gridkit-forms-lookup-grid">
            {picker.renderContent(slot)}
          </div>
          {multiple && keys.length > 0 && (
            <div className="gridkit-forms-lookup-chosen">
              <ChipList
                chips={chips}
                label={strings.lookupChosenRecords}
                collapsed={false}
                maxChips={undefined}
                readOnly={false}
                strings={strings}
                onRemove={(chip) => {
                  const key = keys.find((held) => keyText(held) === chip.id);
                  if (key !== undefined) {
                    dispatch({ type: "remove", keys: [key] });
                  }
                }}
                onExit={() => undefined}
                onPress={() => undefined}
                handle={null}
              />
            </div>
          )}
          <div className="gridkit-forms-lookup-dialog-footer">
            {create !== null && (
              <button
                type="button"
                className="gridkit-forms-lookup-dialog-button"
                // Disabled only to the reader while it waits, so it keeps focus.
                aria-disabled={creating || undefined}
                aria-busy={creating || undefined}
                onMouseDown={pressButton}
                onClick={(event) => {
                  if (!creating) {
                    create(event.nativeEvent);
                  }
                }}
              >
                {creating && (
                  <span className="gridkit-forms-spinner" aria-hidden="true" />
                )}
                {strings.lookupNew}
              </button>
            )}
            {message !== null && (
              <p className="gridkit-forms-lookup-dialog-message" role="alert">
                {message}
              </p>
            )}
            <div className="gridkit-forms-lookup-dialog-actions">
              <button
                type="button"
                className="gridkit-forms-lookup-dialog-button"
                onMouseDown={pressButton}
                onClick={(event) => {
                  dispatch(
                    { type: "cancel", reason: "cancel" },
                    event.nativeEvent,
                  );
                }}
              >
                {strings.lookupCancel}
              </button>
              <button
                type="button"
                className="gridkit-forms-lookup-dialog-button is-primary"
                aria-disabled={!canChoose || undefined}
                onMouseDown={pressButton}
                onClick={(event) => {
                  if (canChoose) {
                    dispatch({ type: "choose" }, event.nativeEvent);
                  }
                }}
              >
                {strings.lookupChoose}
              </button>
            </div>
          </div>
        </div>
      </FieldContext>
    </FormContext>,
    document.body,
  );
}
