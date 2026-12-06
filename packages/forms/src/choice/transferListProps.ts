import type {
  ChoiceOption,
  DisabledOptions,
  MatchMode,
  OptionKey,
  OptionMatcher,
  TransferDetails,
} from "@gridkitjs/forms-core";
import type { ReactNode, Ref } from "react";
import type { InputHandle } from "../useFieldInput";
import type { GroupBaseProps } from "./groupField";
import type { OptionState } from "./OptionList";

/**
 * A `TransferList`'s props: every input's, with its value the chosen keys
 * in the chosen list's order, `null` when none is chosen.
 */
export interface TransferListProps<
  K extends OptionKey,
  T = unknown,
> extends Omit<
  GroupBaseProps<readonly K[], TransferDetails<ChoiceOption<K, T>>>,
  "handleRef"
> {
  /** Every option; those not chosen show in the available list, in this order. */
  readonly options: readonly ChoiceOption<K, T>[];
  /** The options of chosen keys `options` does not hold: their labels show at once. */
  readonly valueOptions?: readonly ChoiceOption<K, T>[] | undefined;
  /** Draws an option's label your way, in both lists; its tick stays the list's. */
  readonly renderOption?:
    ((option: ChoiceOption<K, T>, state: OptionState) => ReactNode) | undefined;
  /** How a search matches. Default `"contains"`. */
  readonly match?: MatchMode | OptionMatcher<ChoiceOption<K, T>> | undefined;
  /** The fields a search reads. Default the label and the keywords. */
  readonly matchFields?: readonly string[] | undefined;
  /** Each list draws only the rows in view. Default: above 100 options. */
  readonly virtualize?: boolean | undefined;
  /** Whether the keys reach disabled options. Default `"skip"`. */
  readonly disabledOptions?: DisabledOptions | undefined;
  /** A search box above each list that filters it. Default false. */
  readonly searchable?: boolean | undefined;
  /** Shown in an empty search box. */
  readonly placeholder?: string | undefined;
  /**
   * The chosen list can be put in order: "Move up" and "Move down"
   * buttons, Alt with ↑ or ↓, and a drag with a mouse or a pen. Default
   * false.
   */
  readonly orderable?: boolean | undefined;
  /** The title and name of the list of options not chosen. Default "Available". */
  readonly availableLabel?: string | undefined;
  /** The title and name of the list of chosen options. Default "Chosen". */
  readonly chosenLabel?: string | undefined;
  /** The most options that can be chosen; a longer value from the app is an error. */
  readonly maxCount?: number | undefined;
  /** The fewest options a value may hold, once it holds one. */
  readonly minCount?: number | undefined;
  /** Each list's height, as a CSS length. Default `--gridkit-forms-list-box-height`. */
  readonly height?: string | undefined;
  /** The transfer list's root element. */
  readonly ref?: Ref<HTMLDivElement> | undefined;
  readonly handleRef?: Ref<InputHandle<readonly K[]>> | undefined;
}
