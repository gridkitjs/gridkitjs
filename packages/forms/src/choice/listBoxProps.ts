import type {
  ChoiceDetails,
  ChoiceOption,
  OptionKey,
  SingleChoiceDetails,
} from "@gridkitjs/forms-core";
import type { Ref } from "react";
import type { InputHandle } from "../useFieldInput";
import type { GroupBaseProps } from "./groupField";
import type { SelectShape } from "./selectModel";
import type { OptionsProps } from "./selectProps";

/** The props every `ListBox` takes, whatever its value. */
export interface ListBoxCommonProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
> extends OptionsProps<K, T, F> {
  /** The options of the value, when the list does not hold them: their labels show at once. */
  readonly valueOptions?: readonly ChoiceOption<K, T>[] | undefined;
  /** A search box above the list that filters it. Default false. */
  readonly searchable?: boolean | undefined;
  /** Shown in the empty search box. */
  readonly placeholder?: string | undefined;
  /** The list's height, as a CSS length. Default `--gridkit-forms-list-box-height`. */
  readonly height?: string | undefined;
  /** The focusable control: the search box when searchable, else the list. */
  readonly ref?: Ref<HTMLElement> | undefined;
}

/** A `ListBox` holding one key, `null` when nothing is chosen. */
export interface SingleListBoxProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    ListBoxCommonProps<K, T, F>,
    Omit<
      GroupBaseProps<K, SingleChoiceDetails<ChoiceOption<K, T>>>,
      "handleRef"
    > {
  readonly multiple?: false | undefined;
  /** The arrow keys choose the option they move to, as a native list does. Default true. */
  readonly selectionFollowsFocus?: boolean | undefined;
  readonly handleRef?: Ref<InputHandle<K>> | undefined;
}

/** A `ListBox` holding several keys in the order chosen, `null` when none is. */
export interface MultipleListBoxProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    ListBoxCommonProps<K, T, F>,
    Omit<
      GroupBaseProps<readonly K[], ChoiceDetails<ChoiceOption<K, T>>>,
      "handleRef"
    > {
  readonly multiple: true;
  /** The most options that can be chosen; a longer value from the app is an error. */
  readonly maxCount?: number | undefined;
  /** The fewest options a value may hold, once it holds one. */
  readonly minCount?: number | undefined;
  /** A "Select all" row at the top of the list. */
  readonly selectAll?: boolean | undefined;
  readonly handleRef?: Ref<InputHandle<readonly K[]>> | undefined;
}

export type ListBoxProps<K extends OptionKey, T = unknown, F = undefined> =
  SingleListBoxProps<K, T, F> | MultipleListBoxProps<K, T, F>;

/** The props the list box draws from: either kind, and its shape. */
export type ListBoxControlProps<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
> = ListBoxCommonProps<K, T, F> &
  Omit<GroupBaseProps<V, D>, "handleRef"> & {
    readonly shape: SelectShape<K, T, V, D>;
    readonly multiple?: boolean | undefined;
    readonly selectionFollowsFocus?: boolean | undefined;
    readonly maxCount?: number | undefined;
    readonly minCount?: number | undefined;
    readonly selectAll?: boolean | undefined;
    readonly handleRef?: Ref<InputHandle<V>> | undefined;
  };
