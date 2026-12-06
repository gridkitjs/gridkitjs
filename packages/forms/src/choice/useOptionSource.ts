import {
  createOptionSourceController,
  SOURCE_IDLE,
  type ChoiceOption,
  type KeyLookup,
  type KeyOf,
  type OptionSource as CoreOptionSource,
  type LoadErrorEvent,
  type OptionCache,
  type OptionQuery,
  type OptionSourceController,
  type OptionSourceOptions,
  type SourceState,
} from "@gridkitjs/forms-core";
import { abortSignals, scheduleTimeout } from "@gridkitjs/forms-dom";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Where a choice input's options come from when they are not a local
 * list: forms-core's `OptionSource` with the browser's `AbortSignal`, so
 * `search` passes its `signal` straight to `fetch`.
 */
export type OptionSource<
  O extends ChoiceOption,
  F = undefined,
> = CoreOptionSource<O, F, AbortSignal>;

/** What `useOptionSource` reads, on every render. */
export interface OptionSourceProps<O extends ChoiceOption, F> {
  readonly source: OptionSource<O, F> | undefined;
  readonly filters: F;
  readonly cache: OptionCache<O> | undefined;
  /** The input's matcher, for a source that leaves matching to the input. */
  readonly match: (option: O, text: string) => boolean;
  readonly onLoadError: ((event: LoadErrorEvent<F>) => void) | undefined;
}

/** A source's state as a render reads it. */
export interface OptionSourceView<O extends ChoiceOption, F> {
  /**
   * The controller, made whether or not there is a source: without one
   * it never asks anything, and its cache still holds the options an
   * input learns, such as one it created.
   */
  readonly controller: OptionSourceController<O, F, AbortSignal>;
  /** Whether the props hold a source. */
  readonly sourced: boolean;
  readonly state: SourceState<O, F>;
  /**
   * What the cache knows of a key. A new function each time labels
   * arrive, so what reads them through it draws again.
   */
  readonly lookup: (key: KeyOf<O>) => KeyLookup<O>;
}

interface SourceSnapshot<O extends ChoiceOption, F> {
  readonly state: SourceState<O, F>;
  readonly version: number;
  readonly lookup: (key: KeyOf<O>) => KeyLookup<O>;
}

/** The source of an input with none: never asked. */
function noSource<O extends ChoiceOption, F>(): OptionSource<O, F> {
  return { search: () => Promise.resolve([]) };
}

/**
 * Binds a choice input to its `source` through forms-core's option source
 * controller, made once and handed the latest props on every render
 * (`setOptions` is silent): requests with the browser's `AbortSignal` and
 * timers, the input's cache, and the view of its state to draw. The
 * controller aborts what is in flight as the input unmounts, and stays
 * usable for a second mount.
 */
export function useOptionSource<O extends ChoiceOption, F>(
  props: OptionSourceProps<O, F>,
): OptionSourceView<O, F> {
  const { onLoadError } = props;
  const options: OptionSourceOptions<O, F, AbortSignal> = {
    source: props.source ?? noSource<O, F>(),
    filters: props.filters,
    abort: abortSignals,
    schedule: scheduleTimeout,
    cache: props.cache,
    match: props.match,
    onError: (error: unknown, query: OptionQuery<F>) => {
      onLoadError?.({ error, query });
    },
  };
  const [controller] = useState(() => createOptionSourceController(options));
  controller.setOptions(options);

  const snapshot = useRef<SourceSnapshot<O, F> | null>(null);
  // On the server no source is asked, so the list never loads.
  const [serverView] = useState<SourceSnapshot<O, F>>(() => ({
    state: SOURCE_IDLE,
    version: 0,
    lookup: (key) => controller.lookup(key),
  }));
  const view = useSyncExternalStore(
    controller.subscribe,
    () => {
      const state = controller.getState();
      const version = controller.getCache().getVersion();
      const last = snapshot.current;
      if (last?.state === state && last.version === version) {
        return last;
      }
      const next: SourceSnapshot<O, F> = {
        state,
        version,
        lookup: (key) => controller.lookup(key),
      };
      snapshot.current = next;
      return next;
    },
    () => serverView,
  );

  useEffect(
    () => () => {
      controller.destroy();
    },
    [controller],
  );

  return {
    controller,
    sourced: props.source !== undefined,
    state: view.state,
    lookup: view.lookup,
  };
}
