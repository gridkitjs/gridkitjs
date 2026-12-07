import {
  filtersKey,
  keyText,
  sameKey,
  sameKeys,
  type FieldController,
  type LookupOption,
  type OptionKey,
  type Validator,
} from "@gridkitjs/forms-core";
import { abortSignals } from "@gridkitjs/forms-dom";
import { useCallback, useEffect, useRef } from "react";
import type { LookupSource } from "./lookupBaseProps";

/** What `useLookupFilters` reads, on every render. */
export interface LookupFiltersProps<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
> {
  readonly keys: (value: V | null) => readonly K[];
  readonly source: LookupSource<LookupOption<K, R>, F> | undefined;
  readonly filters: F | undefined;
  /** New filters clear the value rather than check it. */
  readonly clearOnFiltersChange: boolean;
  /** The value the app controls, `undefined` when it does not. */
  readonly value: V | null | undefined;
  readonly optionOf: (key: K) => LookupOption<K, R> | null;
  /** The lookup's field, once made. */
  readonly controller: () => FieldController<V, D, Event> | null;
}

/**
 * Where a lookup's check of its value against new filters stands. Both
 * states hold the keys the last answer flagged; `checking` holds the
 * abort of the request that will replace them.
 */
type FiltersCheck<K> =
  | { readonly kind: "idle"; readonly flagged: readonly K[] }
  | {
      readonly kind: "checking";
      readonly flagged: readonly K[];
      readonly abort: () => void;
    };

const NO_KEYS: readonly never[] = [];

/**
 * A lookup's value when its filters change by value. By default the value
 * stays and the source's `resolve` is asked for its keys under the new
 * filters, directly rather than through the cache, since a key known
 * before is known whatever the filters; the keys missing from the answer
 * are flagged by `rule`, an error that blocks submit, through
 * `revalidate()`. Choosing another record drops the flag, and so do
 * filters that admit the key again. Without `resolve` nothing is checked.
 * With `clearOnFiltersChange` the value is cleared instead, with `source:
 * "api"`, unless the app changed the value in the same render.
 */
export function useLookupFilters<
  K extends OptionKey,
  R,
  F,
  V,
  D extends object,
>({
  keys,
  source,
  filters,
  clearOnFiltersChange,
  value,
  optionOf,
  controller,
}: LookupFiltersProps<K, R, F, V, D>): Validator<V> {
  const check = useRef<FiltersCheck<K>>({ kind: "idle", flagged: NO_KEYS });

  /** Every move of the check, releasing the request a `checking` state holds. */
  const settle = useCallback(
    (next: FiltersCheck<K>): void => {
      const current = check.current;
      if (current.kind === "checking") {
        current.abort();
      }
      check.current = next;
      if (!sameKeys(current.flagged, next.flagged)) {
        controller()?.revalidate();
      }
    },
    [controller],
  );

  const key = filtersKey(filters);
  const seen = useRef({ filters: key, value });
  useEffect(() => {
    const before = seen.current;
    seen.current = { filters: key, value };
    const field = controller();
    if (before.filters === key || field === null) {
      return;
    }
    const held = field.getState().value;
    if (clearOnFiltersChange) {
      settle({ kind: "idle", flagged: NO_KEYS });
      const appMoved =
        value !== undefined &&
        !sameKeys(keys(before.value ?? null), keys(value));
      if (!appMoved && held !== null) {
        field.setValue(null);
      }
      return;
    }
    const asked = keys(held);
    const resolve = source?.resolve;
    if (asked.length === 0 || resolve === undefined) {
      settle({ kind: "idle", flagged: NO_KEYS });
      return;
    }
    const request = abortSignals();
    const { flagged } = check.current;
    settle({ kind: "checking", flagged, abort: request.abort });
    const answered = (next: readonly K[]): void => {
      if (check.current.kind === "checking" && !request.signal.aborted) {
        settle({ kind: "idle", flagged: next });
      }
    };
    resolve(asked, { filters: filters as F, signal: request.signal }).then(
      (found) => {
        answered(
          asked.filter(
            (asking) => !found.some((option) => sameKey(option.value, asking)),
          ),
        );
      },
      () => {
        // An unanswered check flags nothing: the value is not known to misfit.
        answered(NO_KEYS);
      },
    );
  });
  useEffect(() => {
    const held = check;
    return () => {
      const current = held.current;
      if (current.kind === "checking") {
        current.abort();
      }
    };
  }, []);

  return useCallback<Validator<V>>(
    (held, { messages }) => {
      const { flagged } = check.current;
      const misfit = keys(held).find((heldKey) =>
        flagged.some((flaggedKey) => sameKey(flaggedKey, heldKey)),
      );
      return misfit === undefined
        ? null
        : {
            text: messages.lookupFilteredOut(
              optionOf(misfit)?.label ?? keyText(misfit),
            ),
            code: "lookupFilteredOut",
          };
    },
    [keys, optionOf],
  );
}
