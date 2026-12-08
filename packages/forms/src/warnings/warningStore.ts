import {
  createWarningStore,
  type WarningContext as CoreWarningContext,
  type WarningRule as CoreWarningRule,
  type WarningStore as CoreWarningStore,
} from "@gridkitjs/forms-core";
import { abortSignals } from "@gridkitjs/forms-dom";

/**
 * What a warning rule reads besides the value: forms-core's
 * `WarningContext` with the browser's `AbortSignal`, so a rule passes its
 * `signal` straight to `fetch`.
 */
export type WarningContext<Values = unknown> = CoreWarningContext<
  Values,
  AbortSignal
>;

/** A warning for a field's value, or none, at once or as a promise. */
export type WarningRule<V, Values = unknown> = CoreWarningRule<
  V,
  Values,
  AbortSignal
>;

/** The warnings of a form's fields, run apart from its validation. */
export type WarningStore = CoreWarningStore<AbortSignal>;

/** A store whose rules get the browser's signals, and report a failure to the console. */
export function makeWarningStore(): WarningStore {
  return createWarningStore({
    abort: abortSignals,
    onError: (error, name) => {
      console.error(
        `@gridkitjs/forms: a warning rule of "${name}" failed.`,
        error,
      );
    },
  });
}

let stores: WeakMap<object, WarningStore> | undefined;

/**
 * The warning store of the form `key` stands for, made the first time it
 * is asked for: an adapter keys it by an object its library keeps for the
 * form's lifetime, so every field of the form and the app share one store.
 * It goes when `key` does.
 */
export function warningStoreFor(key: object): WarningStore {
  stores ??= new WeakMap();
  let store = stores.get(key);
  if (store === undefined) {
    store = makeWarningStore();
    stores.set(key, store);
  }
  return store;
}
