import type {
  ChoiceDetails,
  ChoiceOption,
  CreateEvent,
  DisabledOptions,
  HighlightChangeEvent,
  LoadErrorEvent,
  MatchMode,
  OptionCache,
  OptionKey,
  OptionMatcher,
  PopupOpenChange,
  QueryChangeEvent,
  SingleChoiceDetails,
} from "@gridkitjs/forms-core";
import type { ReactNode, Ref } from "react";
import type { InputBaseProps } from "../text/textInputProps";
import type { FieldInputProps, InputHandle } from "../useFieldInput";
import type { OptionColumn, OptionState } from "./OptionList";
import type { SelectShape } from "./selectModel";
import type { OptionSource } from "./useOptionSource";

/** What a choice input does from code, besides what every input does. */
export interface ChoiceHandle<V> extends InputHandle<V> {
  /** Opens the popup, focusing the control first. */
  open(): void;
  close(): void;
  /** Forgets the source's cached pages and, if the list shows, asks again. */
  reload(): void;
}

/** The props of every input with a list of options: where they come from, how they match and are drawn. */
export interface OptionsProps<K extends OptionKey, T, F = undefined> {
  /**
   * The options, in the order they are listed; `group` draws them under
   * headers. With a `source`, options known without asking it.
   */
  readonly options?: readonly ChoiceOption<K, T>[] | undefined;
  /** Where the options come from when they are not a local list: a server, usually. */
  readonly source?: OptionSource<ChoiceOption<K, T>, F> | undefined;
  /** The source's dependent filters (a city list's country), compared by value. */
  readonly filters?: F | undefined;
  /** The source's pages and labels, shared by every input on it. One per input by default. */
  readonly cache?: OptionCache<ChoiceOption<K, T>> | undefined;
  /** How the search text matches: a mode, or a matcher of your own. Default `"contains"`. */
  readonly match?: MatchMode | OptionMatcher<ChoiceOption<K, T>> | undefined;
  /** What the search text is matched against: `"label"`, `"description"`, `"keywords"`, column ids. Default label and keywords. */
  readonly matchFields?: readonly string[] | undefined;
  /** Draws an option's content your way; the row and its tick stay the input's. */
  readonly renderOption?:
    ((option: ChoiceOption<K, T>, state: OptionState) => ReactNode) | undefined;
  /** Draws only the options in view. Default: above 100 rows, and always with a source. */
  readonly virtualize?: boolean | undefined;
  /** Whether the keys reach disabled options, announced as unavailable. Default `"skip"`. */
  readonly disabledOptions?: DisabledOptions | undefined;
  /** The search text changed: typed, or dropped as the popup closed. */
  readonly onQueryChange?:
    ((event: QueryChangeEvent<Event>) => void) | undefined;
  /** The option the keys or the pointer are on changed. */
  readonly onHighlightChange?:
    | ((event: HighlightChangeEvent<ChoiceOption<K, T>, Event>) => void)
    | undefined;
  /** A request to the source failed. */
  readonly onLoadError?: ((event: LoadErrorEvent<F>) => void) | undefined;
}

/** The props every `Select` takes, whatever its value. */
export interface SelectCommonProps<
  K extends OptionKey,
  T,
  F = undefined,
> extends OptionsProps<K, T, F> {
  /** The options of the value, when the list does not hold them: their labels show at once. */
  readonly valueOptions?: readonly ChoiceOption<K, T>[] | undefined;
  /** A text box that filters the list. Default: a button-like control. */
  readonly searchable?: boolean | undefined;
  /** Shown while nothing is chosen. Never a label. */
  readonly placeholder?: string | undefined;
  /** Inside the box, at the inline start. Read with the control. */
  readonly prefix?: ReactNode;
  /** Inside the box, at the inline end. Read with the control. */
  readonly suffix?: ReactNode;
  /** A button in the box that empties the field, shown while something is chosen. */
  readonly clearable?: boolean | undefined;
  /** Lays each option out as a row of these columns, under a header row. */
  readonly columns?: readonly OptionColumn[] | undefined;
  /** A select-only control's content: the chosen options drawn your way, in place of chips. */
  readonly renderValue?:
    ((options: readonly ChoiceOption<K, T>[]) => ReactNode) | undefined;
  /** The popup opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /**
   * Adds a "Create" row for search text no option's label matches. The
   * option it returns, at once or awaited, is chosen; `null` creates
   * nothing.
   */
  readonly onCreate?:
    | ((
        event: CreateEvent<Event>,
      ) => ChoiceOption<K, T> | null | Promise<ChoiceOption<K, T> | null>)
    | undefined;
  /** The focusable control: the `<button>`, or the `<input>` when searchable. */
  readonly ref?: Ref<HTMLElement> | undefined;
}

/** A `Select` holding one key, `null` when nothing is chosen. */
export interface SingleSelectProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    SelectCommonProps<K, T, F>,
    Omit<
      InputBaseProps<
        K,
        HTMLInputElement,
        SingleChoiceDetails<ChoiceOption<K, T>>
      >,
      "ref" | "handleRef"
    >,
    Pick<
      FieldInputProps<
        K,
        HTMLInputElement,
        SingleChoiceDetails<ChoiceOption<K, T>>
      >,
      "onBeforeInput"
    > {
  readonly multiple?: false | undefined;
  /**
   * A searchable select with string keys: text no option's label matches
   * commits as the key itself.
   */
  readonly allowCustomValue?: boolean | undefined;
  readonly handleRef?: Ref<ChoiceHandle<K>> | undefined;
}

/** A `Select` holding several keys in the order chosen, `null` when none is. */
export interface MultipleSelectProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    SelectCommonProps<K, T, F>,
    Omit<
      InputBaseProps<
        readonly K[],
        HTMLInputElement,
        ChoiceDetails<ChoiceOption<K, T>>
      >,
      "ref" | "handleRef"
    > {
  readonly multiple: true;
  /** The most options that can be chosen; a longer value from the app is an error. */
  readonly maxCount?: number | undefined;
  /** The fewest options a value may hold, once it holds one. */
  readonly minCount?: number | undefined;
  /** A "Select all" row at the top of the list. */
  readonly selectAll?: boolean | undefined;
  /** At most this many chips while the field is not focused; as many as fit by default. */
  readonly maxChips?: number | undefined;
  readonly handleRef?: Ref<ChoiceHandle<readonly K[]>> | undefined;
}

export type SelectProps<K extends OptionKey, T = unknown, F = undefined> =
  SingleSelectProps<K, T, F> | MultipleSelectProps<K, T, F>;

/** The props the select's control draws from: either kind of select, and its shape. */
export type SelectControlProps<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
> = SelectCommonProps<K, T, F> &
  Omit<InputBaseProps<V, HTMLInputElement, D>, "ref" | "handleRef"> &
  Pick<FieldInputProps<V, HTMLInputElement, D>, "onBeforeInput"> & {
    readonly shape: SelectShape<K, T, V, D>;
    readonly multiple?: boolean | undefined;
    readonly allowCustomValue?: boolean | undefined;
    readonly maxCount?: number | undefined;
    readonly minCount?: number | undefined;
    readonly selectAll?: boolean | undefined;
    readonly maxChips?: number | undefined;
    readonly handleRef?: Ref<ChoiceHandle<V>> | undefined;
  };
