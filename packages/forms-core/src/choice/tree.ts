import { matchOption, type MatchContext, type OptionMatch } from "./match";
import type { KeyOf, OptionKey, TreeOption } from "./options";

/**
 * What a tree's value holds with several values: every ticked node
 * (`"all"`), ticked nodes with no children (`"leaves"`), or each ticked
 * node whose parent is not ticked, a whole parent standing for its
 * children (`"parent"`).
 */
export type TreeValueMode = "all" | "leaves" | "parent";

/** A node's tick: a parent with some of its enabled children ticked is `"mixed"`. */
export type TickState = "ticked" | "unticked" | "mixed";

/** A tree's shape by key, built once per tree by `createTreeIndex`. */
export interface TreeIndex<K extends OptionKey> {
  /** The top-level keys, in order. */
  readonly roots: readonly K[];
  /** Every key, parents before their children, in order. */
  readonly keys: readonly K[];
  /** Whether the tree holds `key`. */
  readonly has: (key: K) => boolean;
  /** The parent's key; `null` for a top-level or unknown key. */
  readonly parentOf: (key: K) => K | null;
  /** The children's keys; `null` for a leaf, an unknown key or children not loaded yet. */
  readonly childrenOf: (key: K) => readonly K[] | null;
  readonly isDisabled: (key: K) => boolean;
  /** Keys listed again under their own descendant, or twice in the tree: left out, for a development warning. */
  readonly cycles: readonly K[];
}

interface IndexedNode<K> {
  readonly parent: K | null;
  readonly children: readonly K[] | null;
  readonly disabled: boolean;
}

/** The shape of `nodes`, by key. A key met a second time is left out and listed in `cycles`. */
export function createTreeIndex<O extends TreeOption>(
  nodes: readonly O[],
): TreeIndex<KeyOf<O>> {
  type K = KeyOf<O>;
  const byKey = new Map<K, IndexedNode<K>>();
  const keys: K[] = [];
  const cycles: K[] = [];

  const visit = (siblings: readonly TreeOption[], parent: K | null): K[] => {
    const placed: K[] = [];
    for (const node of siblings) {
      const key = node.value as K;
      if (byKey.has(key)) {
        cycles.push(key);
        continue;
      }
      // Held before the children are visited, so a node listed under its
      // own descendant is met as a repeat.
      byKey.set(key, { parent, children: null, disabled: false });
      keys.push(key);
      placed.push(key);
      const children =
        node.children === undefined ? null : visit(node.children, key);
      byKey.set(key, {
        parent,
        children: children?.length === 0 ? null : children,
        disabled: node.disabled === true,
      });
    }
    return placed;
  };
  const roots = visit(nodes, null);

  return {
    roots,
    keys,
    has: (key) => byKey.has(key),
    parentOf: (key) => byKey.get(key)?.parent ?? null,
    childrenOf: (key) => byKey.get(key)?.children ?? null,
    isDisabled: (key) => byKey.get(key)?.disabled === true,
    cycles,
  };
}

/** How ticks treat disabled nodes under cascade. */
export interface TreeTickOptions {
  /**
   * Ticks carry through a disabled node to its enabled descendants, and
   * its state follows theirs. By default a disabled node locks its
   * subtree: ticking an ancestor leaves the whole subtree as it is.
   */
  readonly throughDisabled?: boolean | undefined;
}

const LOCKING: TreeTickOptions = {};

/** Whether `key` has an enabled node anywhere below it. */
function hasEnabledDescendant<K extends OptionKey>(
  tree: TreeIndex<K>,
  key: K,
): boolean {
  return (tree.childrenOf(key) ?? []).some(
    (child) => !tree.isDisabled(child) || hasEnabledDescendant(tree, child),
  );
}

/**
 * The children a parent's tick follows: its enabled children, and with
 * `throughDisabled` the disabled ones with enabled nodes below them.
 */
function countedChildren<K extends OptionKey>(
  tree: TreeIndex<K>,
  key: K,
  options: TreeTickOptions,
): K[] {
  return (tree.childrenOf(key) ?? []).filter(
    (child) =>
      !tree.isDisabled(child) ||
      (options.throughDisabled === true && hasEnabledDescendant(tree, child)),
  );
}

/**
 * Every enabled descendant of `key`, parents first. A disabled node's
 * subtree keeps its ticks, unless they carry through it.
 */
function enabledDescendants<K extends OptionKey>(
  tree: TreeIndex<K>,
  key: K,
  options: TreeTickOptions,
): K[] {
  const found: K[] = [];
  for (const child of tree.childrenOf(key) ?? []) {
    if (!tree.isDisabled(child)) {
      found.push(child, ...enabledDescendants(tree, child, options));
    } else if (options.throughDisabled === true) {
      found.push(...enabledDescendants(tree, child, options));
    }
  }
  return found;
}

/** Parents ticked when every child they count is, unticked otherwise, from `key`'s parent up. */
function settleAncestors<K extends OptionKey>(
  tree: TreeIndex<K>,
  ticked: Set<K>,
  key: K,
  options: TreeTickOptions,
): void {
  for (
    let parent = tree.parentOf(key);
    parent !== null;
    parent = tree.parentOf(parent)
  ) {
    if (tree.isDisabled(parent)) {
      continue;
    }
    const counted = countedChildren(tree, parent, options);
    // A disabled child is never in the set: its state is its descendants'.
    const whole =
      counted.length > 0 &&
      counted.every((child) =>
        tree.isDisabled(child)
          ? tickState(tree, ticked, child, options) === "ticked"
          : ticked.has(child),
      );
    if (whole) {
      ticked.add(parent);
    } else {
      ticked.delete(parent);
    }
  }
}

/**
 * The ticked set after ticking (`tick` true) or unticking `key`. With
 * `cascade`, the tick carries down to every enabled descendant (a
 * disabled node and its subtree keep their state, unless
 * `throughDisabled` carries it on to the enabled nodes below) and up: a
 * parent is ticked exactly when every enabled child is. Without it, the
 * node ticks alone. A disabled node changes nothing.
 *
 * The set keeps the order nodes were ticked in: the node, its
 * descendants, then the parents it completed, bottom up. `treeValue`
 * appends in that order.
 */
export function tickNode<K extends OptionKey>(
  tree: TreeIndex<K>,
  ticked: ReadonlySet<K>,
  key: K,
  tick: boolean,
  cascade: boolean,
  options: TreeTickOptions = LOCKING,
): ReadonlySet<K> {
  if (tree.isDisabled(key)) {
    return ticked;
  }
  return setTick(tree, ticked, key, tick, cascade, options);
}

function setTick<K extends OptionKey>(
  tree: TreeIndex<K>,
  ticked: ReadonlySet<K>,
  key: K,
  tick: boolean,
  cascade: boolean,
  options: TreeTickOptions,
): ReadonlySet<K> {
  const next = new Set(ticked);
  const changed = cascade
    ? [key, ...enabledDescendants(tree, key, options)]
    : [key];
  for (const node of changed) {
    if (tick) {
      next.add(node);
    } else {
      next.delete(node);
    }
  }
  if (cascade) {
    settleAncestors(tree, next, key, options);
  }
  return next;
}

/**
 * A node's tick as a ticked set shows it, for a cascading tree: a node
 * with enabled children (with `throughDisabled`, also disabled children
 * with enabled nodes below) is ticked when they all are, unticked when
 * none is (and it is not ticked itself), and mixed otherwise; a leaf, or
 * a node whose children are not loaded, is ticked when the set holds it.
 */
export function tickState<K extends OptionKey>(
  tree: TreeIndex<K>,
  ticked: ReadonlySet<K>,
  key: K,
  options: TreeTickOptions = LOCKING,
): TickState {
  const counted = countedChildren(tree, key, options);
  if (counted.length === 0) {
    return ticked.has(key) ? "ticked" : "unticked";
  }
  const states = new Set(
    counted.map((child) => tickState(tree, ticked, child, options)),
  );
  if (states.size === 1 && states.has("ticked")) {
    return "ticked";
  }
  return states.size === 1 && states.has("unticked") && !ticked.has(key)
    ? "unticked"
    : "mixed";
}

function inValue<K extends OptionKey>(
  tree: TreeIndex<K>,
  ticked: ReadonlySet<K>,
  key: K,
  mode: TreeValueMode,
): boolean {
  switch (mode) {
    case "all":
      return true;
    case "leaves":
      return tree.childrenOf(key) === null;
    case "parent": {
      const parent = tree.parentOf(key);
      return parent === null || !ticked.has(parent);
    }
  }
}

/**
 * The value a ticked set means in `mode`: the keys of `previous` it still
 * holds, in their order, then the rest in the order they were ticked.
 * Keys the tree does not hold stay. `null` when nothing is ticked.
 */
export function treeValue<K extends OptionKey>(
  tree: TreeIndex<K>,
  ticked: ReadonlySet<K>,
  mode: TreeValueMode,
  previous: readonly K[] | null,
): readonly K[] | null {
  const shown = [...ticked].filter((key) => inValue(tree, ticked, key, mode));
  const kept = (previous ?? []).filter((key) => shown.includes(key));
  const value = [...kept, ...shown.filter((key) => !kept.includes(key))];
  return value.length === 0 ? null : value;
}

/**
 * The ticked set a value means, in any `TreeValueMode`: each key ticks its
 * node and, with `cascade` (the default), its enabled descendants, and
 * the parents follow. A disabled node in the value is ticked too. Keys
 * the tree does not hold stay in the set. Read again once a node's
 * children have loaded, it ticks them when their parent is ticked.
 */
export function tickedFromValue<K extends OptionKey>(
  tree: TreeIndex<K>,
  value: readonly K[] | null,
  cascade = true,
  options: TreeTickOptions = LOCKING,
): ReadonlySet<K> {
  let ticked: ReadonlySet<K> = new Set();
  for (const key of value ?? []) {
    ticked = setTick(tree, ticked, key, true, cascade, options);
  }
  return ticked;
}

/** A visible row of a tree. */
export interface TreeRow<O extends TreeOption> {
  readonly option: O;
  /** Depth from 1: `aria-level`. */
  readonly level: number;
  /** Open, closed, or `null` for a leaf (no children, given or to load). */
  readonly expanded: boolean | null;
  /** The parent's row; `null` at the top. */
  readonly parent: number | null;
  /** How many siblings it has, itself included, and its place among them from 1: `aria-setsize`, `aria-posinset`. */
  readonly size: number;
  readonly position: number;
}

function hasChildNodes(node: TreeOption): boolean {
  return (node.children?.length ?? 0) > 0 || node.hasChildren === true;
}

/**
 * The rows a tree shows: every top-level node, and the children of every
 * open node. A node listed under its own descendant is left out.
 */
export function flattenTree<O extends TreeOption>(
  nodes: readonly O[],
  open: ReadonlySet<KeyOf<O>>,
): readonly TreeRow<O>[] {
  const rows: TreeRow<O>[] = [];
  const path = new Set<KeyOf<O>>();
  const visit = (
    siblings: readonly O[],
    level: number,
    parent: number | null,
  ): void => {
    const shown = siblings.filter((node) => !path.has(node.value));
    shown.forEach((node, index) => {
      const branch = hasChildNodes(node);
      const expanded = branch ? open.has(node.value) : null;
      rows.push({
        option: node,
        level,
        expanded,
        parent,
        size: shown.length,
        position: index + 1,
      });
      if (expanded === true && node.children !== undefined) {
        path.add(node.value);
        visit(node.children as readonly O[], level + 1, rows.length - 1);
        path.delete(node.value);
      }
    });
  };
  visit(nodes, 1, null);
  return rows;
}

/** What a search keeps of a tree. */
export interface TreeSearch<O extends TreeOption> {
  /** Every match and its ancestors; a match keeps all its children. */
  readonly nodes: readonly O[];
  /** The ancestors of the matches, to show open while searching. */
  readonly open: ReadonlySet<KeyOf<O>>;
  /** Where each matching node matched. */
  readonly matches: ReadonlyMap<KeyOf<O>, OptionMatch>;
}

/**
 * The nodes a search keeps: every node `query` matches, with its whole
 * subtree (closed unless a descendant matches too), and the ancestors of
 * every match, open. An empty query keeps the tree as it is.
 */
export function searchTree<O extends TreeOption>(
  nodes: readonly O[],
  query: string,
  context: Omit<MatchContext<O>, "defaultMatch">,
): TreeSearch<O> {
  const open = new Set<KeyOf<O>>();
  const matches = new Map<KeyOf<O>, OptionMatch>();
  if (query.trim() === "") {
    return { nodes, open, matches };
  }
  const path = new Set<KeyOf<O>>();
  const prune = (siblings: readonly O[]): O[] => {
    const kept: O[] = [];
    for (const node of siblings) {
      if (path.has(node.value)) {
        continue;
      }
      path.add(node.value);
      const match = matchOption(node, query, context);
      const children = prune((node.children ?? []) as readonly O[]);
      path.delete(node.value);
      if (match !== null) {
        matches.set(node.value, match);
      }
      if (children.length > 0) {
        open.add(node.value);
      }
      if (match !== null) {
        kept.push(node);
      } else if (children.length > 0) {
        kept.push({ ...node, children });
      }
    }
    return kept;
  };
  return { nodes: prune(nodes), open, matches };
}

/**
 * A node's children loading on demand. `request` numbers the load, so an
 * answer to an earlier one is ignored.
 */
export type ChildrenLoad =
  | { readonly kind: "unloaded" }
  | { readonly kind: "loading"; readonly request: number }
  | { readonly kind: "loaded" }
  | { readonly kind: "failed"; readonly error: unknown };

/** What can happen to a node's children load. */
export type ChildrenLoadAction =
  | { readonly type: "start"; readonly request: number }
  | { readonly type: "loaded"; readonly request: number }
  | { readonly type: "fail"; readonly request: number; readonly error: unknown }
  /** Forget the children: the tree was reloaded. */
  | { readonly type: "reset" };

export const CHILDREN_UNLOADED: ChildrenLoad = { kind: "unloaded" };

/**
 * A children load after `action`. An answer whose `request` is not the
 * one loading is ignored; a load starts again from any state, a retry
 * after a failure among them.
 */
export function childrenLoadReducer(
  state: ChildrenLoad,
  action: ChildrenLoadAction,
): ChildrenLoad {
  switch (action.type) {
    case "start":
      return { kind: "loading", request: action.request };
    case "loaded":
      return state.kind === "loading" && state.request === action.request
        ? { kind: "loaded" }
        : state;
    case "fail":
      return state.kind === "loading" && state.request === action.request
        ? { kind: "failed", error: action.error }
        : state;
    case "reset":
      return CHILDREN_UNLOADED;
  }
}
