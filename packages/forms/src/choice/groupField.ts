import {
  findDuplicateKeys,
  keyText,
  type ChoiceOption,
  type OptionKey,
  type Validator,
} from "@gridkitjs/forms-core";
import { useEffect, useImperativeHandle, useMemo, type Ref } from "react";
import { warnOnce } from "../dev";
import { useFieldContext } from "../field/fieldContext";
import type { InputBaseProps } from "../text/textInputProps";
import { useHandleBasics } from "../inputHandle";
import type { InputHandle } from "../useFieldInput";
import {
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

/**
 * The props every group of options always in view takes: every input's,
 * less what a group has nothing for (a spinner, a clear button), with its
 * `ref` on the group's root.
 */
export type GroupBaseProps<V, D extends object> = Omit<
  InputBaseProps<V, HTMLInputElement, D>,
  "ref" | "loading" | "onClear" | "autoFocus"
>;

/** What `renderOption` is told about an option of a group always in view. */
export interface GroupOptionState {
  /** It is in the value. */
  readonly selected: boolean;
  readonly disabled: boolean;
}

/** What `useGroupField` reads, on every render. */
export interface GroupFieldProps<K extends OptionKey, T, V, D extends object> {
  /** The component's name, for warnings. */
  readonly name: string;
  /** The props the field reads, but for its validators. */
  readonly field: Omit<
    ChoiceFieldProps<V, D>,
    "validators" | "notices" | "replies" | "commitOnLeave"
  >;
  readonly ref: Ref<HTMLElement> | undefined;
  readonly shape: SelectShape<K, T, V, D>;
  readonly options: readonly ChoiceOption<K, T>[];
  readonly validate: Validator<V> | readonly Validator<V>[] | undefined;
}

/** What `useGroupField` gives the group. */
export interface GroupField<K extends OptionKey, T, V, D extends object> {
  readonly choice: ChoiceField<V, D>;
  /** The keys of the value. */
  readonly chosenKeys: readonly K[];
  readonly optionOf: (key: K) => ChoiceOption<K, T> | null;
  /** The key an element stands for, by the text of its key in `value`, or `null`. */
  readonly keyOfText: (text: string) => K | null;
}

const NO_LABELS: ReadonlyMap<string, never> = new Map<string, never>();
const NO_QUERY = (): string => "";

/**
 * A group of options always in view (radios, toggle buttons) bound to its
 * field through `useChoiceField`: the labels of its value as text, a
 * value required when the field or the group says so, and no commit on
 * leaving, since every change commits at once.
 */
export function useGroupField<K extends OptionKey, T, V, D extends object>({
  name,
  field,
  ref,
  shape,
  options,
  validate,
}: GroupFieldProps<K, T, V, D>): GroupField<K, T, V, D> {
  const context = useFieldContext();
  const needsValue = field.required === true || context?.required === true;
  useEffect(() => {
    const duplicates = findDuplicateKeys(options);
    if (duplicates.length > 0) {
      warnOnce(
        `${name}-duplicates:${duplicates.join(",")}`,
        `${name} was given more than one option with the key ${duplicates.map((key) => `"${key}"`).join(", ")}; the first gives the label.`,
      );
    }
  }, [name, options]);

  const optionOf = useMemo(() => optionFinder(options), [options]);
  const keyOfText = useMemo(() => {
    const byText = new Map<string, K>();
    for (const option of options) {
      if (!byText.has(keyText(option.value))) {
        byText.set(keyText(option.value), option.value);
      }
    }
    return (text: string): K | null => byText.get(text) ?? null;
  }, [options]);
  const kind = useMemo(
    () =>
      selectKind({
        shape,
        optionOf,
        searchText: false,
        customValue: false,
        byLabel: NO_LABELS,
        locale: undefined,
        typedQuery: NO_QUERY,
      }),
    [shape, optionOf],
  );
  const validators = useMemo(
    () =>
      selectValidators({
        shape,
        needsValue,
        maxCount: undefined,
        minCount: undefined,
        validate,
      }),
    [shape, needsValue, validate],
  );
  const choice = useChoiceField(
    { ...field, validators, commitOnLeave: false },
    kind,
    false,
    ref,
  );
  const { value } = choice.state;
  const chosenKeys = useMemo(() => shape.keys(value), [shape, value]);
  return { choice, chosenKeys, optionOf, keyOfText };
}

/**
 * The handle of an input made of several focusable parts inside `root`:
 * `focus` moves to the part `focusTarget` finds (the chosen one, or the
 * group's tab stop), and `blur` takes focus from whichever part holds it.
 */
export function useGroupHandle<V, D extends object>(
  handleRef: Ref<InputHandle<V>> | undefined,
  {
    controller,
    disabled,
    strings,
  }: Pick<ChoiceField<V, D>, "controller" | "disabled" | "strings">,
  root: HTMLElement | null,
  focusTarget: (root: HTMLElement) => HTMLElement | null,
): void {
  const basics = useHandleBasics(controller, disabled, strings.lookupChecking);
  useImperativeHandle(
    handleRef,
    () => ({
      get element() {
        return root === null ? null : focusTarget(root);
      },
      focus: (focusOptions) => {
        if (root !== null) {
          basics.focus(focusTarget(root), focusOptions);
        }
      },
      blur: () => {
        const active = root?.ownerDocument.activeElement;
        if (active instanceof HTMLElement && root?.contains(active) === true) {
          active.blur();
        }
      },
      getValue: () => controller.getState().value,
      getText: controller.getText,
      setValue: controller.setValue,
      reset: controller.reset,
      revealMessages: controller.reveal,
      getError: basics.getError,
      restart: basics.restart,
    }),
    [root, controller, focusTarget, basics],
  );
}
