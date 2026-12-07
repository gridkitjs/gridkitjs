import type {
  ChoiceDetails,
  ChoiceOption,
  CodeMatchKind,
  CreateEvent,
  FormsMessages,
  LookupOption,
  LookupSource as CoreLookupSource,
  OptionKey,
  PopupOpenChange,
} from "@gridkitjs/forms-core";
import type { ReactNode, Ref } from "react";
import type { OptionColumn } from "../choice/OptionList";
import type { ChoiceHandle, OptionsProps } from "../choice/selectProps";
import type { InputBaseProps } from "../text/textInputProps";
import type { FieldInputProps } from "../useFieldInput";
import type { LookupShape } from "./lookupModel";

/**
 * Where a lookup's records come from: forms-core's `LookupSource` with the
 * browser's `AbortSignal`, so `search` and `matchCode` pass their `signal`
 * straight to `fetch`.
 */
export type LookupSource<
  O extends ChoiceOption,
  F = undefined,
> = CoreLookupSource<O, F, AbortSignal>;

/** A read-only field beside a lookup's code, showing a text of the chosen record. */
export interface LookupDescription<
  K extends OptionKey = OptionKey,
  R = unknown,
> {
  /** `"description"`, or a key of the option's `columns`. */
  readonly id: string;
  readonly label: string;
  /** A CSS length, its width: `"12rem"`. Default: sized to fit, wrapping. */
  readonly width?: string | undefined;
  /** The text in place of reading `id`: from the record, say. */
  readonly text?: ((option: LookupOption<K, R>) => string) | undefined;
}

/** How a lookup's description fields draw: as text, or as read-only boxes. */
export type LookupDescriptionAppearance = "text" | "field";

/** What a lookup adds to every event it fires. */
export interface LookupDetails<K extends OptionKey, R> extends ChoiceDetails<
  LookupOption<K, R>
> {
  /** The `data` of each option of the value that has one, in its order. */
  readonly records: readonly R[];
  /**
   * How the typed code the event is about matched: `null` when no code
   * was read (a pick, a clear, the API, `onInput` before a commit) or the
   * source failed to answer.
   */
  readonly match: CodeMatchKind | null;
}

/** With one value, the same plus the option and its record. */
export interface SingleLookupDetails<
  K extends OptionKey,
  R,
> extends LookupDetails<K, R> {
  readonly option: LookupOption<K, R> | null;
  readonly previousOption: LookupOption<K, R> | null;
  readonly record: R | null;
  readonly previousRecord: R | null;
}

/** What a lookup's open-record link or button hands `onOpenRecord`. */
export interface LookupOpenRecordEvent<K extends OptionKey, R> {
  readonly option: LookupOption<K, R>;
  /** The option's `data`, or `null` when it has none. */
  readonly record: R | null;
  /** The click; with `recordHref`, `preventDefault()` keeps the link from being followed. */
  readonly nativeEvent: Event;
}

/** A search field of a lookup's picker, drawn as a text input in the search row. */
export interface PickerSearchField {
  /** The key of its text in the search values. */
  readonly id: string;
  readonly label: string;
  readonly placeholder?: string | undefined;
}

/** What a picker's own search area is given, in place of the search fields. */
export interface PickerSearchSlot {
  /** The search values by field id. */
  readonly values: Readonly<Record<string, string>>;
  /** Sets one; the query follows after the debounce. */
  readonly set: (id: string, text: string) => void;
  /** Runs the query now: Enter in a search field. */
  readonly submit: () => void;
}

/** What the content of a lookup's picker or dropdown hands back to the lookup. */
export interface LookupPickerContentHandle {
  /** Focuses its first row: ↓ in a picker's search field, or in the code field over a dropdown. */
  readonly focusFirst: () => void;
}

/**
 * What the content of a lookup's dropdown (a grid of records, drawn in
 * place of the suggestion list) is given: the records the typed code
 * matches, where their source stands, and the means to choose one and to
 * hand focus back to the code field.
 */
export interface LookupDropdownSlot<K extends OptionKey, R> {
  /** The records the suggestions would list for the typed code, in order. */
  readonly options: readonly LookupOption<K, R>[];
  /** The value's keys, to show as selected. */
  readonly keys: readonly K[];
  /**
   * The records are matched in the browser (a local list, or a source
   * whose `filtering` is `"local"`), so sorting them sorts every match;
   * a source's pages cannot be sorted whole.
   */
  readonly local: boolean;
  /** A request for records is waiting or running. */
  readonly busy: boolean;
  /** The last request for records failed. */
  readonly failed: boolean;
  /** The source has another page of records. */
  readonly hasMore: boolean;
  /** Asks the source for its next page. */
  readonly loadMore: () => void;
  /** Asks the source again after a failure. */
  readonly retry: () => void;
  /**
   * Chooses `option` as a pick (`source` and `trigger` `"picker"`): it
   * becomes the value, or joins it with several, the dropdown closes and
   * focus goes back to the code field.
   */
  readonly choose: (
    option: LookupOption<K, R>,
    nativeEvent: Event | null,
  ) => void;
  /** Focuses the code field, leaving the dropdown open: ↑ on the first row. */
  readonly returnFocus: () => void;
  /** The field's `aria-label`, for the content's own name. */
  readonly label: string | undefined;
  /** The `id` of the field's label, which names the content when there is one. */
  readonly labelledBy: string | undefined;
  /** The lookup's messages, for the content's own states: a failed load and its Retry. */
  readonly strings: FormsMessages;
  /**
   * The colour scheme the dropdown is pinned to, its field's, or `null`
   * when it follows the page. Content with a palette of its own (a grid)
   * pins itself to the same scheme.
   */
  readonly scheme: "light" | "dark" | null;
  /** Where the content hands its handle to the lookup; `null` as it goes. */
  readonly setHandle: (handle: LookupPickerContentHandle | null) => void;
}

/**
 * What the content of a lookup's picker dialog (a grid of records) is
 * given: the search, the keys chosen so far, and the means to choose.
 */
export interface LookupPickerSlot<K extends OptionKey, R, F> {
  readonly multiple: boolean;
  /** The search values by field id, as typed. */
  readonly search: Readonly<Record<string, string>>;
  /** Grows each time the search is to run now (Enter in a search field), rather than after the debounce. */
  readonly searchSubmits: number;
  readonly filters: F;
  /** The keys chosen so far, to show as selected: the value's on opening. */
  readonly keys: readonly K[];
  /**
   * Records selected in the content: `"replace"` makes them the keys
   * chosen (one with one value), `"toggle"` ticks each not chosen and
   * unticks each chosen.
   */
  readonly select: (
    options: readonly LookupOption<K, R>[],
    intent: "replace" | "toggle",
  ) => void;
  /** Records no longer chosen. */
  readonly remove: (keys: readonly K[]) => void;
  /**
   * Commits and closes the dialog: `options` when given (a row
   * double-clicked, or Enter on it), else the keys chosen so far. With no
   * `options` it does nothing while the dialog's Choose is disabled.
   */
  readonly choose: (
    options?: readonly LookupOption<K, R>[],
    nativeEvent?: Event,
  ) => void;
  /** The `id` of the dialog's title, which labels the content. */
  readonly labelId: string;
  /** The lookup's messages, for the content's own states: a failed load and its Retry. */
  readonly strings: FormsMessages;
  /** The lookup's locale, which folds the text the content matches its records against. */
  readonly locale: Intl.LocalesArgument;
  /**
   * The colour scheme the dialog is pinned to, its field's, or `null`
   * when it follows the page. Content with a palette of its own (a grid)
   * pins itself to the same scheme.
   */
  readonly scheme: "light" | "dark" | null;
  /** Where the content hands its handle to the dialog; `null` as it goes. */
  readonly setHandle: (handle: LookupPickerContentHandle | null) => void;
}

/**
 * A lookup's picker dialog, opened by F4 or the button in its box. The
 * dialog draws its title, its search fields and its buttons;
 * `renderContent` draws what is chosen from, between the search and the
 * chosen strip.
 */
export interface LookupBasePicker<K extends OptionKey, R, F> {
  /** The dialog's title. Default: `lookupPickerTitle` with the field's label. */
  readonly title?: string | undefined;
  /** The search fields, in one row. Default one field, `{ id: "text", label: lookupSearch }`. */
  readonly searchFields?: readonly PickerSearchField[] | undefined;
  /** Draws the search area your way, in place of `searchFields`. */
  readonly renderSearch?: ((search: PickerSearchSlot) => ReactNode) | undefined;
  readonly renderContent: (slot: LookupPickerSlot<K, R, F>) => ReactNode;
}

/** What a lookup does from code, besides what every choice input does. */
export interface LookupBaseHandle<V> extends ChoiceHandle<V> {
  /** Opens the picker dialog, if the lookup has one. */
  openPicker(): void;
  /** Closes the picker dialog with nothing chosen. */
  closePicker(): void;
}

/** The props every lookup takes, whatever its value. */
export interface LookupCommonProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
> extends Omit<OptionsProps<K, R, F>, "source" | "matchFields"> {
  /**
   * Where the records come from when they are not a local list: a
   * server, usually. `matchCode` answers a typed code exactly; without
   * it, a code no loaded page decides is searched for.
   */
  readonly source?: LookupSource<LookupOption<K, R>, F> | undefined;
  /** What the typed text is matched against in a local list. Default the code, the description and the keywords. */
  readonly matchFields?: readonly string[] | undefined;
  /**
   * When `filters` change by value, clear the value (`onChange` with
   * `source: "api"`), unless the app changes `value` in the same render.
   * By default the value stays: the source's `resolve` is asked for its
   * keys under the new filters, and a key missing from the answer is
   * flagged with `lookupFilteredOut`, an error that blocks submit.
   */
  readonly clearOnFiltersChange?: boolean | undefined;
  /**
   * Turns on recent values: the records chosen by typing or picking are
   * kept in `localStorage` under `"gridkit-forms-lookup:<recentKey>"`,
   * without their `data`, and listed at the top of the suggestions while
   * the code is empty, those chosen under the current `filters` only.
   * Without it nothing is kept.
   */
  readonly recentKey?: string | undefined;
  /** The most recent values kept and listed. Default 5. */
  readonly recentCount?: number | undefined;
  /** The options of the value, when the list does not hold them: their codes and descriptions show at once. */
  readonly valueOptions?: readonly LookupOption<K, R>[] | undefined;
  /** The suggestions' columns, under a header row. Default the code and the description. */
  readonly columns?: readonly OptionColumn[] | undefined;
  /** Shown while the code is empty. Never a label. */
  readonly placeholder?: string | undefined;
  /** Inside the box, at the inline start. Read with the control. */
  readonly prefix?: ReactNode;
  /** Inside the box, at the inline end. Read with the control. */
  readonly suffix?: ReactNode;
  /** A button in the box that empties the field, shown while it has a value or text. */
  readonly clearable?: boolean | undefined;
  /** The suggestions opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /**
   * The dialog F4 and the button in the box open, to choose records from.
   * Without one, F4 opens the suggestions and the box has no button.
   */
  readonly picker?: LookupBasePicker<K, R, F> | undefined;
  /**
   * Draws the dropdown's content in place of the suggestion list: a grid
   * of the records the typed code matches. ↓ in the code field moves focus
   * to its first row, through the handle it gives the slot.
   */
  readonly renderDropdown?:
    ((slot: LookupDropdownSlot<K, R>) => ReactNode) | undefined;
  /** The picker dialog opened or closed, with why: `"picker"` once records were chosen, `"cancel"` with none. */
  readonly onPickerOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /**
   * Adds a "Create" row to the suggestions, for typed text no loaded
   * record's code matches, and a New button to the picker, which creates
   * from the first search field's text. The record it returns, at once or
   * awaited, joins the lookup's records and is chosen (`source`
   * `"picker"`), closing the picker; `null` creates nothing, and a
   * rejection shows `createFailed`.
   */
  readonly onCreate?:
    | ((
        event: CreateEvent<Event>,
      ) => LookupOption<K, R> | null | Promise<LookupOption<K, R> | null>)
    | undefined;
  /** The code's `<input>`. */
  readonly ref?: Ref<HTMLInputElement> | undefined;
}

/** The props of a lookup holding one key, `null` when nothing is chosen. */
export interface SingleLookupBaseProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
>
  extends
    LookupCommonProps<K, R, F>,
    Omit<
      InputBaseProps<K, HTMLInputElement, SingleLookupDetails<K, R>>,
      "ref" | "handleRef"
    >,
    Pick<
      FieldInputProps<K, HTMLInputElement, SingleLookupDetails<K, R>>,
      "onBeforeInput"
    > {
  readonly multiple?: false | undefined;
  /** Read-only fields beside the code showing the chosen record. */
  readonly descriptions?: readonly LookupDescription<K, R>[] | undefined;
  /**
   * How the description fields draw: `"text"` (default), a muted label
   * over plain text, or `"field"`, each a read-only box like the code's,
   * labelled as the form's fields are.
   */
  readonly descriptionAppearance?: LookupDescriptionAppearance | undefined;
  /**
   * Adds a button after the code that opens the chosen record your way:
   * a form or a page of your app. With `recordHref` it runs on the
   * link's click.
   */
  readonly onOpenRecord?:
    ((event: LookupOpenRecordEvent<K, R>) => void) | undefined;
  /**
   * Adds a link after the code to the chosen record's page; `null` for a
   * record with none.
   */
  readonly recordHref?:
    ((option: LookupOption<K, R>) => string | null) | undefined;
  readonly handleRef?: Ref<LookupBaseHandle<K>> | undefined;
}

/**
 * The props of a lookup holding several keys in the order chosen, shown
 * as chips with each record's code and description; `null` when none is.
 */
export interface MultipleLookupBaseProps<
  K extends OptionKey,
  R = unknown,
  F = undefined,
>
  extends
    LookupCommonProps<K, R, F>,
    Omit<
      InputBaseProps<readonly K[], HTMLInputElement, LookupDetails<K, R>>,
      "ref" | "handleRef"
    > {
  readonly multiple: true;
  /** The most records that can be chosen; a longer value from the app is an error. */
  readonly maxCount?: number | undefined;
  /** At most this many chips while the field is not focused; as many as fit by default. */
  readonly maxChips?: number | undefined;
  readonly handleRef?: Ref<LookupBaseHandle<readonly K[]>> | undefined;
}

/** The props of a lookup, with one value or with `multiple` several. */
export type LookupBaseProps<K extends OptionKey, R = unknown, F = undefined> =
  SingleLookupBaseProps<K, R, F> | MultipleLookupBaseProps<K, R, F>;

/** The props the lookup's control draws from: either kind of lookup, and its shape. */
export type LookupControlProps<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
> = LookupCommonProps<K, R, F> &
  Omit<InputBaseProps<V, HTMLInputElement, D>, "ref" | "handleRef"> &
  Pick<FieldInputProps<V, HTMLInputElement, D>, "onBeforeInput"> & {
    readonly shape: LookupShape<K, R, V, D>;
    readonly multiple?: boolean | undefined;
    readonly descriptions?: readonly LookupDescription<K, R>[] | undefined;
    readonly descriptionAppearance?: LookupDescriptionAppearance | undefined;
    readonly onOpenRecord?:
      ((event: LookupOpenRecordEvent<K, R>) => void) | undefined;
    readonly recordHref?:
      ((option: LookupOption<K, R>) => string | null) | undefined;
    readonly maxCount?: number | undefined;
    readonly maxChips?: number | undefined;
    readonly handleRef?: Ref<LookupBaseHandle<V>> | undefined;
  };
