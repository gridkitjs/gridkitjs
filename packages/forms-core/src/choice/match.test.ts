import { describe, expect, it } from "vitest";
import {
  createOptionIndex,
  DEFAULT_MATCH_FIELDS,
  foldText,
  matchOption,
  matchText,
  type MatchMode,
  type OptionMatcher,
  type TextRange,
} from "./match";
import type { ChoiceOption } from "./options";

describe("matchText", () => {
  const rows: readonly [
    locale: string,
    text: string,
    query: string,
    mode: MatchMode,
    result: readonly TextRange[] | null,
  ][] = [
    ["en", "Café", "cafe", "contains", [[0, 4]]],
    ["en", "Cafe\u0301 Noir", "café", "contains", [[0, 5]]],
    ["en", "İstanbul", "ist", "startsWith", [[0, 3]]],
    ["tr", "İstanbul", "ist", "startsWith", [[0, 3]]],
    ["tr", "I\u0307stanbul", "ist", "startsWith", [[0, 4]]],
    ["tr", "istanbul", "İST", "startsWith", [[0, 3]]],
    ["tr", "Irmak", "ir", "startsWith", null],
    ["tr", "Irmak", "ır", "startsWith", [[0, 2]]],
    ["en", "Irmak", "ir", "startsWith", [[0, 2]]],
    ["en", "Kırıkkale", "kirik", "startsWith", [[0, 5]]],
    ["tr", "Kırıkkale", "kirik", "startsWith", null],
    ["tr", "KIRIKKALE", "kırık", "startsWith", [[0, 5]]],
    ["de", "Müller", "MUL", "startsWith", [[0, 3]]],
    ["de", "Straße", "strasse", "contains", null],
    ["en", "ｇｒｉｄ\u3000ｋｉｔ", "kit", "contains", [[5, 8]]],
    ["el", "ΟΔΟΣ", "οδος", "contains", [[0, 4]]],
    ["ja", "がっこう", "かっこう", "contains", null],
    ["hi", "किताब", "कत", "contains", null],
    ["ja", "東京都", "京都", "contains", [[1, 3]]],
    [
      "en",
      "New York",
      "york new",
      "words",
      [
        [0, 3],
        [4, 8],
      ],
    ],
    ["en", "New York", "york new", "contains", null],
    ["en", "Ann-Marie", "marie", "words", [[4, 9]]],
    ["en", "Ann-Marie", "arie", "words", null],
    ["en", "👍🏽 ok", "ok", "contains", [[5, 7]]],
  ];

  it.each(rows)("%s: %s by %s (%s)", (locale, text, query, mode, result) => {
    expect(matchText(text, query, mode, locale)).toEqual(result);
  });

  it("matches everything with nothing highlighted for an empty query", () => {
    expect(matchText("Paris", "  ", "contains", "en")).toEqual([]);
  });

  it("lands highlights on whole graphemes of the original text", () => {
    const text = "Cafe\u0301 au lait";
    const [range] = matchText(text, "fe", "contains", "en") ?? [];
    expect(range).toEqual([2, 5]);
    expect(text.slice(...(range ?? [0, 0]))).toBe("fe\u0301");
  });

  it("highlights a ligature whole when a query matches part of it", () => {
    expect(matchText("ﬁle", "ile", "contains", "en")).toEqual([[0, 3]]);
  });

  it("joins overlapping word ranges", () => {
    expect(matchText("New York", "ne new", "words", "en")).toEqual([[0, 3]]);
  });
});

describe("foldText", () => {
  it("maps every folded unit back to its grapheme", () => {
    const folded = foldText("Ae\u0301ﬁ", "en");
    expect(folded.text).toBe("aefi");
    expect(folded.starts).toEqual([0, 1, 3, 3]);
    expect(folded.ends).toEqual([1, 3, 4, 4]);
  });

  it("keeps Hebrew letters and drops their vowel points", () => {
    expect(foldText("שָׁלוֹם", "he").text).toBe("שלום");
  });
});

describe("matchOption", () => {
  const bolt: ChoiceOption<number> = {
    value: 1,
    label: "Steel bolt M8",
    description: "Zinc plated",
    columns: { code: "4711-08" },
    keywords: ["fastener"],
  };

  it("matches an extra column by its id", () => {
    expect(
      matchOption(bolt, "4711", {
        mode: "contains",
        locale: "en",
        fields: ["label", "code"],
      }),
    ).toEqual({ fields: { code: [[0, 4]] } });
  });

  it("matches a keyword with nothing to highlight", () => {
    expect(
      matchOption(bolt, "fast", {
        mode: "startsWith",
        locale: "en",
        fields: DEFAULT_MATCH_FIELDS,
      }),
    ).toEqual({ fields: { keywords: [] } });
  });

  it("matches the description only when the fields name it", () => {
    const context = { mode: "contains", locale: "en" } as const;
    expect(
      matchOption(bolt, "zinc", { ...context, fields: DEFAULT_MATCH_FIELDS }),
    ).toBeNull();
    expect(
      matchOption(bolt, "zinc", { ...context, fields: ["description"] }),
    ).toEqual({ fields: { description: [[0, 4]] } });
  });

  it("lets each query word match a different field", () => {
    expect(
      matchOption(bolt, "4711 steel", {
        mode: "words",
        locale: "en",
        fields: ["label", "code"],
      }),
    ).toEqual({ fields: { label: [[0, 5]], code: [[0, 4]] } });
  });

  it("highlights every field that matched", () => {
    expect(
      matchOption(
        { value: 2, label: "Bolt", columns: { kind: "Bolt" } },
        "bo",
        { mode: "startsWith", locale: "en", fields: ["label", "kind"] },
      ),
    ).toEqual({ fields: { label: [[0, 2]], kind: [[0, 2]] } });
  });
});

describe("createOptionIndex", () => {
  const cities: ChoiceOption<string>[] = [
    { value: "par", label: "Paris" },
    { value: "lyo", label: "Lyon" },
    { value: "ber", label: "Berlin", keywords: ["BER"] },
    { value: "mun", label: "München", keywords: ["Munich"] },
  ];
  const index = createOptionIndex(cities, DEFAULT_MATCH_FIELDS, "en");

  it("returns every hit in list order with its place", () => {
    expect(index.search("n", "contains").map((hit) => hit.index)).toEqual([
      1, 2, 3,
    ]);
    expect(index.search("mun", "startsWith")).toEqual([
      {
        option: cities[3],
        index: 3,
        match: { fields: { label: [[0, 3]], keywords: [] } },
      },
    ]);
  });

  it("matches one option by its place", () => {
    expect(index.matchAt(0, "ari", "contains")).toEqual({
      fields: { label: [[1, 4]] },
    });
    expect(index.matchAt(9, "ari", "contains")).toBeNull();
  });

  it("lets an app matcher decide, wrapping the built-in one", () => {
    const seen: string[] = [];
    const matcher: OptionMatcher<ChoiceOption<string>> = (
      option,
      query,
      context,
    ) => {
      seen.push(context.mode);
      if (option.value === "lyo") {
        return true;
      }
      if (option.value === "par") {
        return false;
      }
      return context.defaultMatch(option, query);
    };
    expect(
      index.search("ber", "startsWith", matcher).map((hit) => hit.match),
    ).toEqual([{ fields: {} }, { fields: { label: [[0, 3]], keywords: [] } }]);
    expect(seen).toHaveLength(4);
  });

  it("lets the built-in matcher match another query or a foreign option", () => {
    const matcher: OptionMatcher<ChoiceOption<string>> = (
      option,
      _query,
      { defaultMatch },
    ) =>
      option.value === "par"
        ? defaultMatch({ value: "x", label: "Lyon" }, "ly")
        : defaultMatch(option, "ly");
    expect(
      index.search("anything", "startsWith", matcher).map((hit) => hit.index),
    ).toEqual([0, 1]);
  });
});
