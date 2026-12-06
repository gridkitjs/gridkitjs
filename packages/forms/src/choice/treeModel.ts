import {
  CHILDREN_UNLOADED,
  keyText,
  type ChildrenLoad,
  type KeyOf,
  type TreeOption,
  type TreeRow,
} from "@gridkitjs/forms-core";

/** A tree's node as the list draws it: its row, and whether its children are loading. */
export interface TreeNodeRow<O extends TreeOption> extends TreeRow<O> {
  readonly kind: "node";
  readonly loading: boolean;
}

/**
 * A row under an open node whose children are not there: `"loading"`
 * while they load (hidden from assistive technology, never active), or
 * `"retry"` after the load failed, which loads them again when chosen.
 */
export interface TreeStatusRow<O extends TreeOption> {
  readonly kind: "loading" | "retry";
  readonly parentKey: KeyOf<O>;
  readonly level: number;
  readonly parent: number;
}

export type TreeListRow<O extends TreeOption> =
  TreeNodeRow<O> | TreeStatusRow<O>;

/**
 * `nodes` with the children loaded on demand in place, by key as text. A
 * node listed under its own descendant is left as it is, not followed.
 */
export function withChildren<O extends TreeOption>(
  nodes: readonly O[],
  loaded: ReadonlyMap<string, readonly O[]>,
): readonly O[] {
  if (loaded.size === 0) {
    return nodes;
  }
  const path = new Set<KeyOf<O>>();
  const visit = (siblings: readonly O[]): readonly O[] =>
    siblings.map((node) => {
      const children = loaded.get(keyText(node.value)) ?? node.children;
      if (children === undefined || path.has(node.value)) {
        return node;
      }
      path.add(node.value);
      const placed = visit(children as readonly O[]);
      path.delete(node.value);
      return { ...node, children: placed };
    });
  return visit(nodes);
}

/** Every node of a tree, parents before their children; each key once. */
export function treeNodes<O extends TreeOption>(
  nodes: readonly O[],
): readonly O[] {
  const found: O[] = [];
  const seen = new Set<KeyOf<O>>();
  const visit = (siblings: readonly O[]): void => {
    for (const node of siblings) {
      if (seen.has(node.value)) {
        continue;
      }
      seen.add(node.value);
      found.push(node);
      visit((node.children ?? []) as readonly O[]);
    }
  };
  visit(nodes);
  return found;
}

/** Whether a node's children are still to be loaded: `hasChildren`, none given. */
export function childrenToLoad(node: TreeOption): boolean {
  return node.hasChildren === true && node.children === undefined;
}

/**
 * The rows a tree list draws from `flattenTree`'s: each node, and under
 * an open node whose children are not there a loading or retry row, each
 * row's `parent` counted among the rows drawn.
 */
export function treeListRows<O extends TreeOption>(
  flat: readonly TreeRow<O>[],
  loadOf: (key: KeyOf<O>) => ChildrenLoad,
): readonly TreeListRow<O>[] {
  const rows: TreeListRow<O>[] = [];
  const placed: number[] = [];
  for (const row of flat) {
    const load =
      row.expanded === null ? CHILDREN_UNLOADED : loadOf(row.option.value);
    rows.push({
      ...row,
      kind: "node",
      parent: row.parent === null ? null : (placed[row.parent] ?? null),
      loading: load.kind === "loading",
    });
    const at = rows.length - 1;
    placed.push(at);
    if (row.expanded === true && row.option.children === undefined) {
      rows.push({
        kind: load.kind === "failed" ? "retry" : "loading",
        parentKey: row.option.value,
        level: row.level + 1,
        parent: at,
      });
    }
  }
  return rows;
}

/** The nodes a search keeps open: every node of a source's answer whose children it gave. */
export function givenParents<O extends TreeOption>(
  nodes: readonly O[],
): ReadonlySet<KeyOf<O>> {
  return new Set(
    treeNodes(nodes)
      .filter((node) => (node.children?.length ?? 0) > 0)
      .map((node) => node.value),
  );
}
