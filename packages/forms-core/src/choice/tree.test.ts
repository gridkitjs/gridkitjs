import { describe, expect, it } from "vitest";
import type { TreeOption } from "./options";
import {
  CHILDREN_UNLOADED,
  childrenLoadReducer,
  createTreeIndex,
  flattenTree,
  searchTree,
  tickedFromValue,
  tickNode,
  tickState,
  treeValue,
  type TreeValueMode,
} from "./tree";

const europe: TreeOption<string>[] = [
  {
    value: "europe",
    label: "Europe",
    children: [
      {
        value: "france",
        label: "France",
        children: [
          { value: "paris", label: "Paris" },
          { value: "lyon", label: "Lyon" },
        ],
      },
      {
        value: "germany",
        label: "Germany",
        children: [
          { value: "berlin", label: "Berlin" },
          { value: "munich", label: "Munich" },
        ],
      },
    ],
  },
];
const tree = createTreeIndex(europe);

/** Ticks keys one after another, as a user would, and reads the value after each. */
function tickInTurn(
  mode: TreeValueMode,
  keys: readonly string[],
): (readonly string[] | null)[] {
  let ticked: ReadonlySet<string> = new Set();
  let value: readonly string[] | null = null;
  return keys.map((key) => {
    ticked = tickNode(tree, ticked, key, true, true);
    value = treeValue(tree, ticked, mode, value);
    return value;
  });
}

describe("createTreeIndex", () => {
  it("indexes the shape by key", () => {
    expect(tree.roots).toEqual(["europe"]);
    expect(tree.keys).toEqual([
      "europe",
      "france",
      "paris",
      "lyon",
      "germany",
      "berlin",
      "munich",
    ]);
    expect(tree.parentOf("paris")).toBe("france");
    expect(tree.parentOf("europe")).toBeNull();
    expect(tree.childrenOf("germany")).toEqual(["berlin", "munich"]);
    expect(tree.childrenOf("paris")).toBeNull();
    expect(tree.has("rome")).toBe(false);
    expect(tree.cycles).toEqual([]);
  });

  it("leaves out a node listed under its own descendant", () => {
    const looped: TreeOption<string> = { value: "a", label: "A" };
    const cyclic = createTreeIndex([
      { ...looped, children: [{ value: "b", label: "B", children: [looped] }] },
    ]);
    expect(cyclic.keys).toEqual(["a", "b"]);
    expect(cyclic.childrenOf("b")).toBeNull();
    expect(cyclic.cycles).toEqual(["a"]);
  });
});

describe("value modes", () => {
  const turns = ["france", "berlin", "munich"];

  it("all: every ticked node, completed parents appended bottom up", () => {
    expect(tickInTurn("all", turns)).toEqual([
      ["france", "paris", "lyon"],
      ["france", "paris", "lyon", "berlin"],
      ["france", "paris", "lyon", "berlin", "munich", "germany", "europe"],
    ]);
  });

  it("leaves: ticked nodes with no children", () => {
    expect(tickInTurn("leaves", turns)).toEqual([
      ["paris", "lyon"],
      ["paris", "lyon", "berlin"],
      ["paris", "lyon", "berlin", "munich"],
    ]);
  });

  it("parent: a whole parent stands for its children", () => {
    expect(tickInTurn("parent", turns)).toEqual([
      ["france"],
      ["france", "berlin"],
      ["europe"],
    ]);
  });

  it("reads each mode's value back as the same ticked set", () => {
    const ticked = tickNode(tree, new Set(), "france", true, true);
    for (const mode of ["all", "leaves", "parent"] as const) {
      const value = treeValue(tree, ticked, mode, null);
      expect(new Set(tickedFromValue(tree, value))).toEqual(new Set(ticked));
    }
  });

  it("keeps keys the tree does not hold", () => {
    const ticked = tickedFromValue(tree, ["gone", "paris"]);
    expect(treeValue(tree, ticked, "leaves", ["gone", "paris"])).toEqual([
      "gone",
      "paris",
    ]);
  });

  it("is null with nothing ticked", () => {
    expect(treeValue(tree, new Set(), "all", ["paris"])).toBeNull();
  });
});

describe("ticks", () => {
  it("carry down, and up when a parent's enabled children are all ticked", () => {
    let ticked = tickNode(tree, new Set(), "paris", true, true);
    expect(tickState(tree, ticked, "france")).toBe("mixed");
    expect(tickState(tree, ticked, "europe")).toBe("mixed");
    ticked = tickNode(tree, ticked, "lyon", true, true);
    expect(tickState(tree, ticked, "france")).toBe("ticked");
    expect(ticked.has("france")).toBe(true);
    ticked = tickNode(tree, ticked, "france", false, true);
    expect([...ticked]).toEqual([]);
    expect(tickState(tree, ticked, "europe")).toBe("unticked");
  });

  it("leave disabled nodes as they are", () => {
    const withDisabled = createTreeIndex([
      {
        value: "fruit",
        label: "Fruit",
        children: [
          { value: "apple", label: "Apple" },
          { value: "plum", label: "Plum", disabled: true },
        ],
      },
    ]);
    const ticked = tickNode(withDisabled, new Set(), "fruit", true, true);
    expect([...ticked]).toEqual(["fruit", "apple"]);
    expect(tickState(withDisabled, ticked, "fruit")).toBe("ticked");
    expect(tickNode(withDisabled, ticked, "plum", true, true)).toBe(ticked);
  });

  describe("through a disabled node", () => {
    const branch: TreeOption<string>[] = [
      {
        value: "shop",
        label: "Shop",
        children: [
          { value: "tools", label: "Tools" },
          {
            value: "archive",
            label: "Archive",
            disabled: true,
            children: [
              { value: "old", label: "Old" },
              { value: "older", label: "Older" },
            ],
          },
        ],
      },
    ];
    const shop = createTreeIndex(branch);
    const through = { throughDisabled: true };

    it("lock its subtree by default", () => {
      const ticked = tickNode(shop, new Set(), "shop", true, true);
      expect([...ticked]).toEqual(["shop", "tools"]);
      expect(tickState(shop, ticked, "archive")).toBe("unticked");
    });

    it("carry on to the enabled nodes below with throughDisabled", () => {
      let ticked = tickNode(shop, new Set(), "shop", true, true, through);
      expect([...ticked]).toEqual(["shop", "tools", "old", "older"]);
      expect(tickState(shop, ticked, "archive", through)).toBe("ticked");
      ticked = tickNode(shop, ticked, "old", false, true, through);
      expect(tickState(shop, ticked, "archive", through)).toBe("mixed");
      expect(tickState(shop, ticked, "shop", through)).toBe("mixed");
      expect(ticked.has("shop")).toBe(false);
      ticked = tickNode(shop, ticked, "old", true, true, through);
      expect(ticked.has("shop")).toBe(true);
      expect(ticked.has("archive")).toBe(false);
    });

    it("read a value back the same way", () => {
      expect([...tickedFromValue(shop, ["shop"], true, through)]).toEqual([
        "shop",
        "tools",
        "old",
        "older",
      ]);
    });
  });

  it("tick a ticked parent's children once they have loaded", () => {
    const lazy: TreeOption<string>[] = [
      { value: "asia", label: "Asia", hasChildren: true },
    ];
    const loaded: TreeOption<string>[] = [
      {
        value: "asia",
        label: "Asia",
        children: [
          { value: "japan", label: "Japan" },
          { value: "korea", label: "Korea" },
        ],
      },
    ];
    expect([...tickedFromValue(createTreeIndex(lazy), ["asia"])]).toEqual([
      "asia",
    ]);
    const ticked = tickedFromValue(createTreeIndex(loaded), ["asia"]);
    expect([...ticked]).toEqual(["asia", "japan", "korea"]);
  });

  it("tick one node alone without cascade", () => {
    const ticked = tickNode(tree, new Set(), "france", true, false);
    expect([...ticked]).toEqual(["france"]);
    expect(treeValue(tree, ticked, "all", null)).toEqual(["france"]);
    expect([...tickedFromValue(tree, ["france"], false)]).toEqual(["france"]);
  });

  it("show a ticked parent whose children are not loaded as ticked", () => {
    const lazy = createTreeIndex([
      { value: "asia", label: "Asia", hasChildren: true },
    ]);
    const ticked = tickNode(lazy, new Set(), "asia", true, true);
    expect(tickState(lazy, ticked, "asia")).toBe("ticked");
    expect(treeValue(lazy, ticked, "parent", null)).toEqual(["asia"]);
  });
});

describe("flattenTree", () => {
  it("shows the children of open nodes with their levels and places", () => {
    const rows = flattenTree(europe, new Set(["europe", "germany"]));
    expect(
      rows.map(({ option, level, expanded, parent, size, position }) => [
        option.value,
        level,
        expanded,
        parent,
        size,
        position,
      ]),
    ).toEqual([
      ["europe", 1, true, null, 1, 1],
      ["france", 2, false, 0, 2, 1],
      ["germany", 2, true, 0, 2, 2],
      ["berlin", 3, null, 2, 2, 1],
      ["munich", 3, null, 2, 2, 2],
    ]);
  });

  it("marks a node whose children load on demand as closed, not a leaf", () => {
    const rows = flattenTree(
      [{ value: "asia", label: "Asia", hasChildren: true }],
      new Set(),
    );
    expect(rows[0]?.expanded).toBe(false);
  });

  it("stops at a node listed under its own descendant", () => {
    const a: TreeOption<string> = { value: "a", label: "A" };
    const cyclic: TreeOption<string>[] = [
      { ...a, children: [{ value: "b", label: "B", children: [a] }] },
    ];
    const rows = flattenTree(cyclic, new Set(["a", "b"]));
    expect(rows.map((row) => row.option.value)).toEqual(["a", "b"]);
  });
});

describe("searchTree", () => {
  const context = {
    mode: "contains",
    locale: "en",
    fields: ["label"],
  } as const;

  it("keeps a hit three levels down with its path, open", () => {
    const found = searchTree(europe, "muni", context);
    expect(found.nodes).toEqual([
      {
        ...europe[0],
        children: [
          {
            value: "germany",
            label: "Germany",
            children: [{ value: "munich", label: "Munich" }],
          },
        ],
      },
    ]);
    expect([...found.open]).toEqual(["germany", "europe"]);
    expect(found.matches.get("munich")).toEqual({
      fields: { label: [[0, 4]] },
    });
    expect(
      flattenTree(found.nodes, found.open).map((row) => row.option.value),
    ).toEqual(["europe", "germany", "munich"]);
  });

  it("keeps a match's children reachable, closed", () => {
    const found = searchTree(europe, "france", context);
    const france = found.nodes[0]?.children?.[0];
    expect(france?.children).toHaveLength(2);
    expect(found.open.has("france")).toBe(false);
  });

  it("keeps the tree as it is for an empty query", () => {
    const found = searchTree(europe, " ", context);
    expect(found.nodes).toBe(europe);
    expect(found.open.size).toBe(0);
  });

  it("keeps nothing when nothing matches", () => {
    expect(searchTree(europe, "rome", context).nodes).toEqual([]);
  });
});

describe("childrenLoadReducer", () => {
  it("loads, and ignores an answer to an earlier load", () => {
    const loading = childrenLoadReducer(CHILDREN_UNLOADED, {
      type: "start",
      request: 2,
    });
    expect(loading).toEqual({ kind: "loading", request: 2 });
    expect(childrenLoadReducer(loading, { type: "loaded", request: 1 })).toBe(
      loading,
    );
    expect(
      childrenLoadReducer(loading, { type: "loaded", request: 2 }),
    ).toEqual({ kind: "loaded" });
  });

  it("holds a failure's error until a retry starts again", () => {
    const failed = childrenLoadReducer(
      { kind: "loading", request: 1 },
      { type: "fail", request: 1, error: "offline" },
    );
    expect(failed).toEqual({ kind: "failed", error: "offline" });
    expect(
      childrenLoadReducer(failed, { type: "fail", request: 1, error: "x" }),
    ).toBe(failed);
    expect(childrenLoadReducer(failed, { type: "start", request: 2 })).toEqual({
      kind: "loading",
      request: 2,
    });
    expect(childrenLoadReducer(failed, { type: "reset" })).toBe(
      CHILDREN_UNLOADED,
    );
  });
});
