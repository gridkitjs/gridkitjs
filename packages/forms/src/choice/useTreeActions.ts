import {
  sameKey,
  type KeyOf,
  type NavigableRow,
  type TickState,
  type TreeOption,
} from "@gridkitjs/forms-core";
import type { ListboxChoice, ListboxExpand } from "@gridkitjs/forms-dom";
import { useMemo } from "react";
import {
  childrenToLoad,
  type TreeListRow,
  type TreeNodeRow,
} from "./treeModel";
import type { TreeChildren } from "./useTreeChildren";
import type { TreeView } from "./useTreeView";

/** What the activation reads of a tree's rows. */
export interface TreeRowFacts {
  readonly navigableRows: readonly NavigableRow[];
  /** The first row holding a chosen node, `null` when none shows. */
  readonly chosenRow: number | null;
  /** The node rows, without the loading and "Try again" rows. */
  readonly nodeCount: number;
}

/** The rows as the keys see them: a node is an option, "Try again" an action, a loading row a header. */
export function useTreeRowFacts<O extends TreeOption>(
  rows: readonly TreeListRow<O>[],
  chosenKeys: readonly KeyOf<O>[],
): TreeRowFacts {
  const navigableRows = useMemo(
    () =>
      rows.map((row): NavigableRow => ({
        kind:
          row.kind === "node"
            ? "option"
            : row.kind === "retry"
              ? "action"
              : "header",
        disabled: row.kind === "node" && row.option.disabled === true,
      })),
    [rows],
  );
  const chosenRow = useMemo(() => {
    const at = rows.findIndex(
      (row) =>
        row.kind === "node" &&
        chosenKeys.some((key) => sameKey(key, row.option.value)),
    );
    return at === -1 ? null : at;
  }, [rows, chosenKeys]);
  const nodeCount = useMemo(
    () => rows.filter((row) => row.kind === "node").length,
    [rows],
  );
  return { navigableRows, chosenRow, nodeCount };
}

/** What `useTreeActions` reads, on every render. */
export interface TreeActionsProps<O extends TreeOption> {
  readonly rows: readonly TreeListRow<O>[];
  readonly view: TreeView<O>;
  readonly children: TreeChildren<O>;
  readonly ticks: {
    readonly tick: (key: KeyOf<O>, tick: boolean, nativeEvent: Event) => void;
    readonly tickOf: (option: O) => TickState;
  };
  readonly multiple: boolean;
  readonly selectableParents: boolean;
  /** With one value, chooses the node, commits and closes. */
  readonly pickOne: (key: KeyOf<O>, nativeEvent: Event) => void;
  /** Says that children started loading. */
  readonly announceLoading: () => void;
}

/** What the tree's rows do when the keys or the pointer open or choose one. */
export function useTreeActions<O extends TreeOption>({
  rows,
  view,
  children,
  ticks,
  multiple,
  selectableParents,
  pickOne,
  announceLoading,
}: TreeActionsProps<O>): {
  readonly onExpand: (at: number, expand: ListboxExpand) => void;
  readonly onChoose: (
    at: number,
    picked: ListboxChoice,
    nativeEvent: Event,
  ) => void;
} {
  function loadIfNeeded(option: O): void {
    const load = children.loadOf(option.value).kind;
    if (childrenToLoad(option) && (load === "unloaded" || load === "failed")) {
      children.load(option.value);
      announceLoading();
    }
  }

  function onExpand(at: number, expand: ListboxExpand): void {
    const row = rows[at];
    if (row?.kind !== "node") {
      return;
    }
    const targets =
      expand === "siblings"
        ? rows.filter(
            (other): other is TreeNodeRow<O> =>
              other.kind === "node" &&
              other.parent === row.parent &&
              other.expanded === false,
          )
        : [row];
    const opening = expand !== false;
    view.setOpen(
      targets.map((target) => target.option.value),
      opening,
    );
    if (opening) {
      for (const target of targets) {
        loadIfNeeded(target.option);
      }
    }
  }

  function onChoose(
    at: number,
    picked: ListboxChoice,
    nativeEvent: Event,
  ): void {
    const row = rows[at];
    if (row?.kind !== "node") {
      if (row?.kind === "retry") {
        children.load(row.parentKey);
      }
      return;
    }
    const { option } = row;
    if (option.disabled === true) {
      return;
    }
    if (multiple) {
      ticks.tick(option.value, ticks.tickOf(option) !== "ticked", nativeEvent);
    } else if (row.expanded !== null && !selectableParents) {
      onExpand(at, !row.expanded);
    } else if (picked.kind === "one") {
      pickOne(option.value, nativeEvent);
    }
  }

  return { onExpand, onChoose };
}
