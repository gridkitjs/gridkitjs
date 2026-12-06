import {
  keyText,
  removeKeys,
  sameKey,
  tickedFromValue,
  tickNode,
  tickState,
  treeValue,
  type ChangeSource,
  type ChildrenLoad,
  type KeyList,
  type OptionKey,
  type TickState,
  type TreeIndex,
  type TreeOption,
  type TreeTickOptions,
  type TreeValueMode,
} from "@gridkitjs/forms-core";
import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { childrenToLoad } from "./treeModel";

/** What `useTreeTicks` reads, on every render. */
export interface TreeTicksProps<K extends OptionKey, T> {
  readonly index: TreeIndex<K>;
  readonly multiple: boolean;
  readonly chosenKeys: readonly K[];
  readonly valueMode: TreeValueMode;
  readonly cascade: boolean;
  readonly throughDisabled: boolean;
  readonly nodeOf: (key: K) => TreeOption<K, T> | null;
  readonly loadOf: (key: K) => ChildrenLoad;
  readonly load: (key: K) => void;
  /** Sets the value to these keys, as a change. */
  readonly changeKeys: (
    next: KeyList<K>,
    source: ChangeSource,
    nativeEvent: Event | null,
  ) => void;
}

/** What `useTreeTicks` gives the tree. */
export interface TreeTicks<K extends OptionKey, T> {
  /** A node's tick: with one value, ticked when it is the value. */
  readonly tickOf: (option: TreeOption<K, T>) => TickState;
  /** Ticks or unticks a node, carrying the tick down and up with `cascade`. */
  readonly tick: (key: K, tick: boolean, nativeEvent: Event | null) => void;
  /** The keys left once `key`'s node is unticked: what removing its chip leaves. */
  readonly withoutKey: (held: readonly K[], key: K) => KeyList<K>;
}

/**
 * A tree's ticks with several values. The ticked set is read from the
 * value on every change of it or of the tree (so children that load under
 * a ticked parent arrive ticked), and a tick turns back into a value in
 * `valueMode`. In `"all"` and `"leaves"` modes, ticking a node whose
 * children are not loaded loads them first and ticks once they are in.
 */
export function useTreeTicks<K extends OptionKey, T>({
  index,
  multiple,
  chosenKeys,
  valueMode,
  cascade,
  throughDisabled,
  nodeOf,
  loadOf,
  load,
  changeKeys,
}: TreeTicksProps<K, T>): TreeTicks<K, T> {
  const options = useMemo<TreeTickOptions>(
    () => ({ throughDisabled }),
    [throughDisabled],
  );
  const ticked = useMemo(
    () =>
      multiple
        ? tickedFromValue(index, chosenKeys, cascade, options)
        : new Set<K>(),
    [multiple, index, chosenKeys, cascade, options],
  );
  const mode = cascade ? valueMode : "all";

  const valueAfter = useCallback(
    (key: K, tick: boolean, held: readonly K[]): KeyList<K> =>
      treeValue(
        index,
        tickNode(index, ticked, key, tick, cascade, options),
        mode,
        held,
      ),
    [index, ticked, cascade, options, mode],
  );

  /** Ticks waiting for a node's children to load, by key as text. */
  const waiting = useRef(new Map<string, { key: K; tick: boolean }>());

  const tick = (key: K, ticking: boolean, nativeEvent: Event | null): void => {
    const node = nodeOf(key);
    if (
      ticking &&
      cascade &&
      valueMode !== "parent" &&
      node !== null &&
      childrenToLoad(node)
    ) {
      waiting.current.set(keyText(key), { key, tick: ticking });
      if (loadOf(key).kind !== "loading") {
        load(key);
      }
      return;
    }
    changeKeys(valueAfter(key, ticking, chosenKeys), "picker", nativeEvent);
  };

  // Once a waiting node's children are in, its tick applies; a failed
  // load drops it.
  useLayoutEffect(() => {
    for (const [text, { key, tick: ticking }] of waiting.current) {
      const state = loadOf(key).kind;
      if (state === "failed" || state === "unloaded") {
        waiting.current.delete(text);
        continue;
      }
      const node = nodeOf(key);
      if (state === "loaded" && (node === null || !childrenToLoad(node))) {
        waiting.current.delete(text);
        changeKeys(valueAfter(key, ticking, chosenKeys), "picker", null);
      }
    }
  });

  const tickOf = useCallback(
    (option: TreeOption<K, T>): TickState => {
      if (!multiple) {
        return chosenKeys.some((key) => sameKey(key, option.value))
          ? "ticked"
          : "unticked";
      }
      if (!cascade) {
        return ticked.has(option.value) ? "ticked" : "unticked";
      }
      return tickState(index, ticked, option.value, options);
    },
    [multiple, chosenKeys, cascade, ticked, index, options],
  );

  const withoutKey = useCallback(
    (held: readonly K[], key: K): KeyList<K> =>
      index.has(key) ? valueAfter(key, false, held) : removeKeys(held, [key]),
    [index, valueAfter],
  );

  return { tickOf, tick, withoutKey };
}
