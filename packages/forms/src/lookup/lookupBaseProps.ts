import type {
  ChoiceDetails,
  ChoiceOption,
  CodeMatchKind,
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
  readonly handleRef?: Ref<ChoiceHandle<K>> | undefined;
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
  readonly handleRef?: Ref<ChoiceHandle<readonly K[]>> | undefined;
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
    readonly maxCount?: number | undefined;
    readonly maxChips?: number | undefined;
    readonly handleRef?: Ref<ChoiceHandle<V>> | undefined;
  };
