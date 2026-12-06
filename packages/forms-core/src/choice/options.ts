/** What identifies an option, and what a choice input's value holds. */
export type OptionKey = string | number | bigint | boolean;

/** One choice. A minor release may add optional members. */
export interface ChoiceOption<K extends OptionKey = OptionKey, T = unknown> {
  /** The key the value holds; unique within its list. */
  readonly value: K;
  /** Plain text: shown, matched, typed ahead to, announced, written in display mode. */
  readonly label: string;
  /** A second line under the label; matched only when the match fields name it. */
  readonly description?: string | undefined;
  /**
   * Never chosen by the user. The keys skip it unless the list makes
   * disabled options reachable (`DisabledOptions`).
   */
  readonly disabled?: boolean | undefined;
  /** The group's label: options sharing it are drawn under one header. */
  readonly group?: string | undefined;
  /** Text of extra columns, by column id. */
  readonly columns?: Readonly<Record<string, string>> | undefined;
  /** More text to match on, never shown: a code, synonyms. */
  readonly keywords?: readonly string[] | undefined;
  /** The app's own record, handed back in events and templates. */
  readonly data?: T | undefined;
}

/** The key type of an option type. */
export type KeyOf<O extends ChoiceOption> = O["value"];

/** A tree node: an option with children, given or loaded on demand. */
export interface TreeOption<
  K extends OptionKey = OptionKey,
  T = unknown,
> extends ChoiceOption<K, T> {
  readonly children?: readonly TreeOption<K, T>[] | undefined;
  /** Children exist but are not given: the source's `children` loads them. */
  readonly hasChildren?: boolean | undefined;
}

/**
 * Whether two keys are one: `Object.is`, so `NaN` equals itself and `0`
 * and `-0` differ.
 */
export function sameKey(a: OptionKey, b: OptionKey): boolean {
  return Object.is(a, b);
}

/**
 * A key as text: what a hidden input submits, and what duplicate checks
 * compare, since a form submission cannot tell `1` from `"1"`.
 */
export function keyText(key: OptionKey): string {
  return String(key);
}

/**
 * The option a renderer shows for a key whose option is not known: its
 * text as the label.
 */
export function standInOption<K extends OptionKey, T = unknown>(
  key: K,
): ChoiceOption<K, T> {
  return { value: key, label: keyText(key) };
}

/**
 * The text of every key that more than one option in `options` holds, by
 * `keyText`, each once, in the order of the second occurrence. A renderer
 * draws every row and warns about these; the first option gives the label.
 */
export function findDuplicateKeys(
  options: readonly ChoiceOption[],
): readonly string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const option of options) {
    const text = keyText(option.value);
    if (seen.has(text)) {
      duplicates.add(text);
    } else {
      seen.add(text);
    }
  }
  return [...duplicates];
}

/** A row that does something rather than being a value. */
export type OptionAction =
  | {
      readonly kind: "selectAll";
      readonly scope: "matching" | "loaded" | "all";
    }
  | { readonly kind: "create"; readonly text: string }
  | { readonly kind: "retry" };

/** One row of an option list as a renderer draws it and a listbox moves over it. */
export type OptionRow<O extends ChoiceOption> =
  | {
      readonly kind: "header";
      readonly label: string;
      /** How many options the group shows. */
      readonly size: number;
    }
  | {
      readonly kind: "option";
      readonly option: O;
      /** Its group's label; `null` for an option with none. */
      readonly group: string | null;
      /** Its place among the options, from 0: `aria-posinset` is one more. */
      readonly position: number;
    }
  | { readonly kind: "action"; readonly action: OptionAction };

/** Action rows around the options: "Select all" first, "Create" or "Try again" last. */
export interface OptionRowActions {
  readonly start?: readonly OptionAction[] | undefined;
  readonly end?: readonly OptionAction[] | undefined;
}

/**
 * The rows an option list draws. Groups appear in the order of their first
 * option, each keeping its options' order, under a header; options with no
 * group form a group with no header, placed the same way. A group with no
 * option to show has no header either, so a search that filters out a
 * group's options removes the group.
 */
export function flattenOptions<O extends ChoiceOption>(
  options: readonly O[],
  actions: OptionRowActions = {},
): readonly OptionRow<O>[] {
  const groups = new Map<string | null, O[]>();
  for (const option of options) {
    const group = option.group ?? null;
    const members = groups.get(group);
    if (members === undefined) {
      groups.set(group, [option]);
    } else {
      members.push(option);
    }
  }
  const rows: OptionRow<O>[] = (actions.start ?? []).map(actionRow<O>);
  let position = 0;
  for (const [group, members] of groups) {
    if (group !== null) {
      rows.push({ kind: "header", label: group, size: members.length });
    }
    for (const option of members) {
      rows.push({ kind: "option", option, group, position });
      position += 1;
    }
  }
  rows.push(...(actions.end ?? []).map(actionRow<O>));
  return rows;
}

function actionRow<O extends ChoiceOption>(action: OptionAction): OptionRow<O> {
  return { kind: "action", action };
}
