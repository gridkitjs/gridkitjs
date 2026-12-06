import type {
  ChoiceDetails,
  MatchMode,
  OptionKey,
  SingleChoiceDetails,
  TreeOption,
  TreeValueMode,
} from "@gridkitjs/forms-core";
import type { Ref } from "react";
import type { InputBaseProps } from "../text/textInputProps";
import type { FieldInputProps } from "../useFieldInput";
import type { SelectShape } from "./selectModel";
import type {
  ChoiceHandle,
  OptionsProps,
  SelectCommonProps,
} from "./selectProps";
import type { TreeSource } from "./useTreeChildren";

/** The props every `TreeSelect` takes, whatever its value. */
export interface TreeSelectCommonProps<K extends OptionKey, T, F = undefined>
  extends
    Omit<OptionsProps<K, T, F>, "options" | "source" | "match">,
    Pick<
      SelectCommonProps<K, T, F>,
      | "valueOptions"
      | "searchable"
      | "placeholder"
      | "prefix"
      | "suffix"
      | "clearable"
      | "onOpenChange"
      | "ref"
    > {
  /** The tree: top-level nodes, each with its `children`, or `hasChildren` for children the source loads. */
  readonly options?: readonly TreeOption<K, T>[] | undefined;
  /**
   * Where the nodes come from when they are not a local tree: `search`
   * gives the top-level nodes for empty text and the matches with their
   * ancestors for a query, and `children` a node's children on demand.
   */
  readonly source?: TreeSource<TreeOption<K, T>, F> | undefined;
  /** How the search text matches a node's label. Default `"contains"`. */
  readonly match?: MatchMode | undefined;
  /** The nodes open at first: their keys, or `"all"` for a small tree. */
  readonly defaultExpanded?: readonly K[] | "all" | undefined;
}

/** A `TreeSelect` holding one key, `null` when nothing is chosen. */
export interface SingleTreeSelectProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    TreeSelectCommonProps<K, T, F>,
    Omit<
      InputBaseProps<
        K,
        HTMLInputElement,
        SingleChoiceDetails<TreeOption<K, T>>
      >,
      "ref" | "handleRef"
    >,
    Pick<
      FieldInputProps<
        K,
        HTMLInputElement,
        SingleChoiceDetails<TreeOption<K, T>>
      >,
      "onBeforeInput"
    > {
  readonly multiple?: false | undefined;
  /** Whether a node with children can be chosen, or only opened. Default true. */
  readonly selectableParents?: boolean | undefined;
  readonly handleRef?: Ref<ChoiceHandle<K>> | undefined;
}

/** A `TreeSelect` holding the ticked nodes' keys, `null` when none is. */
export interface MultipleTreeSelectProps<
  K extends OptionKey,
  T = unknown,
  F = undefined,
>
  extends
    TreeSelectCommonProps<K, T, F>,
    Omit<
      InputBaseProps<
        readonly K[],
        HTMLInputElement,
        ChoiceDetails<TreeOption<K, T>>
      >,
      "ref" | "handleRef"
    > {
  readonly multiple: true;
  /**
   * What the value holds: every ticked node (`"all"`, the default), the
   * ticked leaves (`"leaves"`), or a whole parent in place of its
   * children (`"parent"`).
   */
  readonly valueMode?: TreeValueMode | undefined;
  /** Ticks carry down to the children and up to a whole parent. Default true. */
  readonly cascade?: boolean | undefined;
  /**
   * Ticks carry through a disabled node to the enabled nodes below it. By
   * default a disabled node locks its subtree: ticking an ancestor leaves
   * it as it is.
   */
  readonly tickThroughDisabled?: boolean | undefined;
  /** At most this many chips while the field is not focused; as many as fit by default. */
  readonly maxChips?: number | undefined;
  readonly handleRef?: Ref<ChoiceHandle<readonly K[]>> | undefined;
}

export type TreeSelectProps<K extends OptionKey, T = unknown, F = undefined> =
  SingleTreeSelectProps<K, T, F> | MultipleTreeSelectProps<K, T, F>;

/** The props the tree select's control draws from: either kind, and its shape. */
export type TreeSelectControlProps<
  K extends OptionKey,
  T,
  F,
  V,
  D extends object,
> = TreeSelectCommonProps<K, T, F> &
  Omit<InputBaseProps<V, HTMLInputElement, D>, "ref" | "handleRef"> &
  Pick<FieldInputProps<V, HTMLInputElement, D>, "onBeforeInput"> & {
    readonly shape: SelectShape<K, T, V, D>;
    readonly multiple?: boolean | undefined;
    readonly selectableParents?: boolean | undefined;
    readonly valueMode?: TreeValueMode | undefined;
    readonly cascade?: boolean | undefined;
    readonly tickThroughDisabled?: boolean | undefined;
    readonly maxChips?: number | undefined;
    readonly handleRef?: Ref<ChoiceHandle<V>> | undefined;
  };
