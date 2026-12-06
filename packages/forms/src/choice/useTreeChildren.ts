import {
  CHILDREN_UNLOADED,
  childrenLoadReducer,
  filtersKey,
  keyText,
  toOptionPage,
  type ChildrenLoad,
  type ChildrenLoadAction,
  type KeyOf,
  type OptionCursor,
  type OptionPage,
  type TreeOption,
  type TreeSource as CoreTreeSource,
} from "@gridkitjs/forms-core";
import { abortSignals } from "@gridkitjs/forms-dom";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";

/**
 * Where a tree's nodes come from when they are not a local tree:
 * forms-core's `TreeSource` with the browser's `AbortSignal`, whose
 * `children` loads a node's children on demand.
 */
export type TreeSource<O extends TreeOption, F = undefined> = CoreTreeSource<
  O,
  F,
  AbortSignal
>;

/** One node's children: their load, and what it brought. */
interface ChildrenEntry<O> {
  readonly load: ChildrenLoad;
  readonly children: readonly O[] | null;
}

type ChildrenAction<O> =
  | {
      readonly type: "load";
      readonly key: string;
      readonly action: ChildrenLoadAction;
      readonly children?: readonly O[];
    }
  | { readonly type: "forget" };

const NO_ENTRIES: ReadonlyMap<string, never> = new Map<string, never>();

/** Every node's children load after `action`, by key as text; forms-core's `childrenLoadReducer` per node. */
function childrenReducer<O>(
  entries: ReadonlyMap<string, ChildrenEntry<O>>,
  action: ChildrenAction<O>,
): ReadonlyMap<string, ChildrenEntry<O>> {
  if (action.type === "forget") {
    return entries.size === 0 ? entries : NO_ENTRIES;
  }
  const entry = entries.get(action.key);
  const before = entry?.load ?? CHILDREN_UNLOADED;
  const load = childrenLoadReducer(before, action.action);
  if (load === before) {
    return entries;
  }
  const next = new Map(entries);
  next.set(action.key, {
    load,
    children:
      load.kind === "loaded"
        ? (action.children ?? entry?.children ?? null)
        : (entry?.children ?? null),
  });
  return next;
}

/** Every page of a node's children, in order. */
async function allChildren<O extends TreeOption, F>(
  source: TreeSource<O, F>,
  parent: KeyOf<O>,
  filters: F,
  signal: AbortSignal,
): Promise<readonly O[]> {
  const children: O[] = [];
  let cursor: OptionCursor | null = null;
  do {
    const page: OptionPage<O> = toOptionPage(
      await source.children(parent, { filters, signal, cursor }),
    );
    children.push(...page.options);
    cursor = page.next ?? null;
  } while (cursor !== null);
  return children;
}

/** What `useTreeChildren` reads, on every render. */
export interface TreeChildrenProps<O extends TreeOption, F> {
  readonly source: TreeSource<O, F> | undefined;
  readonly filters: F;
  /** Children arrived: their labels are known from now on. */
  readonly onLoaded: (children: readonly O[]) => void;
}

/** What `useTreeChildren` gives the tree. */
export interface TreeChildren<O extends TreeOption> {
  /** The children loaded so far, by their parent's key as text. */
  readonly loaded: ReadonlyMap<string, readonly O[]>;
  readonly loadOf: (key: KeyOf<O>) => ChildrenLoad;
  /** Asks the source for a node's children, every page of them; a retry too. */
  readonly load: (key: KeyOf<O>) => void;
  /** Drops every load, in flight or done: the source was reloaded. */
  readonly forget: () => void;
}

/**
 * A tree's children loading on demand through its source's `children`:
 * each node's `ChildrenLoad`, numbered so a superseded answer is
 * ignored, and the abort of each load in flight, all aborted when the
 * filters change, on `forget` and on unmount.
 */
export function useTreeChildren<O extends TreeOption, F>({
  source,
  filters,
  onLoaded,
}: TreeChildrenProps<O, F>): TreeChildren<O> {
  const [entries, dispatch] = useReducer(
    childrenReducer<O>,
    NO_ENTRIES as ReadonlyMap<string, ChildrenEntry<O>>,
  );
  const latest = useRef({ source, filters, onLoaded });
  useLayoutEffect(() => {
    latest.current = { source, filters, onLoaded };
  });
  const requests = useRef(0);
  const aborts = useRef(new Map<string, () => void>());

  const abortAll = useCallback(() => {
    for (const abort of aborts.current.values()) {
      abort();
    }
    aborts.current.clear();
  }, []);
  useEffect(() => abortAll, [abortAll]);
  const forget = useCallback(() => {
    abortAll();
    dispatch({ type: "forget" });
  }, [abortAll]);
  const filtered = filtersKey(filters);
  const shownFor = useRef(filtered);
  useLayoutEffect(() => {
    if (shownFor.current !== filtered) {
      shownFor.current = filtered;
      forget();
    }
  }, [filtered, forget]);

  const load = useCallback((key: KeyOf<O>) => {
    const { source: current, filters: asked } = latest.current;
    if (current === undefined) {
      return;
    }
    const text = keyText(key);
    aborts.current.get(text)?.();
    const { signal, abort } = abortSignals();
    aborts.current.set(text, abort);
    requests.current += 1;
    const request = requests.current;
    dispatch({ type: "load", key: text, action: { type: "start", request } });
    const settle = (): void => {
      if (aborts.current.get(text) === abort) {
        aborts.current.delete(text);
      }
    };
    allChildren(current, key, asked, signal).then(
      (children) => {
        if (signal.aborted) {
          return;
        }
        settle();
        latest.current.onLoaded(children);
        dispatch({
          type: "load",
          key: text,
          action: { type: "loaded", request },
          children,
        });
      },
      (error: unknown) => {
        if (signal.aborted) {
          return;
        }
        settle();
        dispatch({
          type: "load",
          key: text,
          action: { type: "fail", request, error },
        });
      },
    );
  }, []);

  const loaded = useMemo(() => {
    const children = new Map<string, readonly O[]>();
    for (const [key, entry] of entries) {
      if (entry.children !== null) {
        children.set(key, entry.children);
      }
    }
    return children;
  }, [entries]);
  const loadOf = useCallback(
    (key: KeyOf<O>): ChildrenLoad =>
      entries.get(keyText(key))?.load ?? CHILDREN_UNLOADED,
    [entries],
  );

  return { loaded, loadOf, load, forget };
}
