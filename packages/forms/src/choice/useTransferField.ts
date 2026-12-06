import {
  findDuplicateKeys,
  hasKey,
  sameKeys,
  standInOption,
  transferDetails,
  type ChoiceOption,
  type OptionKey,
  type TransferDetails,
  type Validator,
} from "@gridkitjs/forms-core";
import { useEffect, useMemo, useState } from "react";
import { warnOnce } from "../dev";
import { useFieldContext } from "../field/fieldContext";
import { useFormSettings } from "../settings";
import {
  multipleShape,
  optionFinder,
  selectKind,
  selectValidators,
  type SelectShape,
} from "./selectModel";
import {
  useChoiceField,
  type ChoiceField,
  type ChoiceFieldProps,
} from "./useChoiceField";

type TransferShape<K extends OptionKey, T> = SelectShape<
  K,
  T,
  readonly K[],
  TransferDetails<ChoiceOption<K, T>>
>;

function transferShape<K extends OptionKey, T>(): TransferShape<K, T> {
  return { ...multipleShape<K, T>(), details: transferDetails };
}

/** What `useTransferField` reads, on every render. */
export interface TransferFieldProps<K extends OptionKey, T> {
  /** The props the field reads, but for its validators. */
  readonly field: Omit<
    ChoiceFieldProps<readonly K[], TransferDetails<ChoiceOption<K, T>>>,
    "validators" | "notices" | "replies" | "commitOnLeave"
  >;
  readonly options: readonly ChoiceOption<K, T>[];
  readonly valueOptions: readonly ChoiceOption<K, T>[];
  readonly maxCount: number | undefined;
  readonly minCount: number | undefined;
  readonly validate:
    Validator<readonly K[]> | readonly Validator<readonly K[]>[] | undefined;
}

/** What `useTransferField` gives the transfer list. */
export interface TransferField<K extends OptionKey, T> {
  readonly choice: ChoiceField<
    readonly K[],
    TransferDetails<ChoiceOption<K, T>>
  >;
  readonly chosenKeys: readonly K[];
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  /** The options not chosen, in option order. */
  readonly available: readonly ChoiceOption<K, T>[];
  /**
   * The chosen options in the value's order, out of their groups (a group
   * would gather them out of that order); a key no option holds is a
   * stand-in.
   */
  readonly chosen: readonly ChoiceOption<K, T>[];
  /**
   * Picks `next` and commits it (`"picker"`), with `query` as the search
   * text its details carry. False when the field refused the change.
   */
  readonly pick: (
    next: readonly K[] | null,
    query: string,
    nativeEvent: Event,
  ) => boolean;
}

const NO_LABELS: ReadonlyMap<string, never> = new Map<string, never>();

/** The search text of the list a move came from, which its details carry. */
function searchTextHolder(): {
  readonly read: () => string;
  readonly write: (text: string) => void;
} {
  let text = "";
  return {
    read: () => text,
    write: (next) => {
      text = next;
    },
  };
}

function ungrouped<O extends ChoiceOption>(option: O): O {
  return option.group === undefined ? option : { ...option, group: undefined };
}

/**
 * A transfer list bound to its field through `useChoiceField`: its value
 * the chosen keys in order, with no commit on leaving since every move
 * commits at once, and the two lists it is drawn as.
 */
export function useTransferField<K extends OptionKey, T>({
  field,
  options,
  valueOptions,
  maxCount,
  minCount,
  validate,
}: TransferFieldProps<K, T>): TransferField<K, T> {
  const context = useFieldContext();
  const settings = useFormSettings();
  const needsValue = field.required === true || context?.required === true;
  const locale = field.locale ?? (context?.settings ?? settings).locale;
  const [shape] = useState(transferShape<K, T>);
  const [query] = useState(searchTextHolder);

  useEffect(() => {
    const duplicates = findDuplicateKeys(options);
    if (duplicates.length > 0) {
      warnOnce(
        `TransferList-duplicates:${duplicates.join(",")}`,
        `TransferList was given more than one option with the key ${duplicates.map((key) => `"${key}"`).join(", ")}; the first gives the label.`,
      );
    }
  }, [options]);

  const optionOf = useMemo(
    () => optionFinder([...options, ...valueOptions]),
    [options, valueOptions],
  );
  const kind = useMemo(
    () =>
      selectKind({
        shape,
        optionOf,
        searchText: false,
        customValue: false,
        byLabel: NO_LABELS,
        locale,
        typedQuery: query.read,
      }),
    [shape, optionOf, locale, query],
  );
  const validators = useMemo(
    () => selectValidators({ shape, needsValue, maxCount, minCount, validate }),
    [shape, needsValue, maxCount, minCount, validate],
  );
  const choice = useChoiceField(
    { ...field, validators, commitOnLeave: false },
    kind,
    false,
    undefined,
  );
  const { value } = choice.state;
  const chosenKeys = useMemo(() => shape.keys(value), [shape, value]);
  const available = useMemo(
    () => options.filter((option) => !hasKey(chosenKeys, option.value)),
    [options, chosenKeys],
  );
  const chosen = useMemo(
    () =>
      chosenKeys.map((key) =>
        ungrouped(optionOf(key) ?? standInOption<K, T>(key)),
      ),
    [chosenKeys, optionOf],
  );

  const { controller } = choice;
  return {
    choice,
    chosenKeys,
    optionOf,
    available,
    chosen,
    pick: (next, searchText, nativeEvent) => {
      query.write(searchText);
      controller.pick(next, "picker", "picker", nativeEvent);
      query.write("");
      return sameKeys(controller.getState().value, next);
    },
  };
}
