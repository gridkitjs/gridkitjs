import {
  createTreeIndex,
  flattenTree,
  keyText,
  searchTree,
  type ChildrenLoad,
  type KeyOf,
  type MatchMode,
  type OptionMatch,
  type TreeIndex,
  type TreeOption,
} from "@gridkitjs/forms-core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { warnOnce } from "../dev";
import {
  givenParents,
  treeListRows,
  treeNodes,
  type TreeListRow,
} from "./treeModel";

/** A tree's index and its nodes by key, read again when the tree changes. */
export function useTreeIndex<O extends TreeOption>(
  tree: readonly O[],
): {
  readonly index: TreeIndex<KeyOf<O>>;
  readonly nodeOf: (key: KeyOf<O>) => O | null;
} {
  const index = useMemo(() => createTreeIndex(tree), [tree]);
  const nodeOf = useMemo(() => {
    const byText = new Map(
      treeNodes(tree).map((node) => [keyText(node.value), node]),
    );
    return (key: KeyOf<O>): O | null => byText.get(keyText(key)) ?? null;
  }, [tree]);
  useEffect(() => {
    if (index.cycles.length > 0) {
      const keys = index.cycles.map((key) => `"${keyText(key)}"`).join(", ");
      warnOnce(
        `tree-select-cycles:${keys}`,
        `TreeSelect was given the key ${keys} more than once, or under its own descendant; it shows once.`,
      );
    }
  }, [index]);
  return { index, nodeOf };
}

/** What `useTreeView` reads, on every render. */
export interface TreeViewProps<O extends TreeOption> {
  readonly tree: readonly O[];
  readonly query: string;
  readonly match: MatchMode;
  readonly matchFields: readonly string[];
  readonly locale: Intl.LocalesArgument;
  /** A source searches by itself: its answer is the pruned tree. */
  readonly sourced: boolean;
  /** The nodes open at first: keys, or `"all"`. Read once. */
  readonly defaultExpanded: readonly KeyOf<O>[] | "all" | undefined;
  readonly loadOf: (key: KeyOf<O>) => ChildrenLoad;
}

/** What `useTreeView` gives the tree. */
export interface TreeView<O extends TreeOption> {
  readonly rows: readonly TreeListRow<O>[];
  /** Where the search text matched each node it matched. */
  readonly matches: ReadonlyMap<KeyOf<O>, OptionMatch>;
  readonly isOpen: (key: KeyOf<O>) => boolean;
  /** Opens or closes nodes. */
  readonly setOpen: (keys: readonly KeyOf<O>[], open: boolean) => void;
}

/** The nodes open while a search shows, kept for the query they were opened under. */
interface SearchOpen<K> {
  readonly query: string;
  readonly open: ReadonlySet<K>;
}

function withKeys<K>(
  open: ReadonlySet<K>,
  keys: readonly K[],
  add: boolean,
): ReadonlySet<K> {
  const next = new Set(open);
  for (const key of keys) {
    if (add) {
      next.add(key);
    } else {
      next.delete(key);
    }
  }
  return next;
}

/**
 * What a tree shows: the nodes the user opened, or while searching every
 * match with its path open (the user's own open nodes come back once the
 * search ends), drawn as flat rows with a loading or retry row under an
 * open node whose children are not there.
 */
export function useTreeView<O extends TreeOption>({
  tree,
  query,
  match,
  matchFields,
  locale,
  sourced,
  defaultExpanded,
  loadOf,
}: TreeViewProps<O>): TreeView<O> {
  type K = KeyOf<O>;
  const [userOpen, setUserOpen] = useState<ReadonlySet<K>>(() =>
    defaultExpanded === "all"
      ? givenParents(tree)
      : new Set(defaultExpanded ?? []),
  );
  const [searchOpen, setSearchOpen] = useState<SearchOpen<K> | null>(null);

  const searching = query.trim() !== "";
  const search = useMemo(
    () =>
      searching
        ? searchTree(tree, query, { mode: match, locale, fields: matchFields })
        : null,
    [searching, tree, query, match, locale, matchFields],
  );
  const searchedOpen = useMemo(
    () => (search === null ? null : sourced ? givenParents(tree) : search.open),
    [search, sourced, tree],
  );
  const nodes = search === null || sourced ? tree : search.nodes;
  const open =
    searchedOpen === null
      ? userOpen
      : searchOpen?.query === query
        ? searchOpen.open
        : searchedOpen;

  const flat = useMemo(() => flattenTree(nodes, open), [nodes, open]);
  const rows = useMemo(() => treeListRows(flat, loadOf), [flat, loadOf]);

  const setOpen = useCallback(
    (keys: readonly K[], opening: boolean) => {
      if (searchedOpen === null) {
        setUserOpen((held) => withKeys(held, keys, opening));
      } else {
        setSearchOpen({ query, open: withKeys(open, keys, opening) });
      }
    },
    [searchedOpen, query, open],
  );
  const isOpen = useCallback((key: K) => open.has(key), [open]);

  return {
    rows,
    matches: search?.matches ?? NO_MATCHES,
    isOpen,
    setOpen,
  };
}

const NO_MATCHES: ReadonlyMap<never, OptionMatch> = new Map<
  never,
  OptionMatch
>();

/** The ancestors of `key`, nearest first: what must be open to show it. */
export function ancestorsOf<K>(parentOf: (key: K) => K | null, key: K): K[] {
  const found: K[] = [];
  for (
    let parent = parentOf(key);
    parent !== null && !found.includes(parent);
    parent = parentOf(parent)
  ) {
    found.push(parent);
  }
  return found;
}
