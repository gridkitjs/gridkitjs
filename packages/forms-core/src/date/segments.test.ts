import { describe, expect, test } from "vitest";

import { defaultFormsMessages as messages } from "../messages/formsMessages";
import type { ParseContext, ParseResult } from "../parse";
import {
  dateParser,
  dateTimeParser,
  formatDateSegments,
  formatDateTimeSegments,
  formatTimeSegments,
  timeParser,
} from "./dateField";
import {
  dateLayout,
  joinSegments,
  splitSegments,
  type DateLayout,
  type SegmentType,
} from "./layout";
import { pivotYear } from "./reading";
import {
  idleSegments,
  segmentAria,
  segmentReducer,
  type SegmentAction,
  type SegmentContext,
  type SegmentState,
  type SegmentStep,
} from "./segments";
import type { PlainDate, PlainDateTime, PlainTime } from "./values";

const TODAY: PlainDate = "2026-11-25";
/** Where an empty segment steps from: today, and 0 for a time. */
const REFERENCE: Partial<Record<SegmentType, number>> = {
  year: 2026,
  month: 11,
  day: 25,
};

type Fields = "date" | "time" | "dateTime";

function parse<V>(
  parser: (text: string, context: ParseContext<V>) => ParseResult<V>,
  locale: string,
  text: string,
): ParseResult<V> {
  const context: ParseContext<V> = {
    defaultParse: (typed) => parser(typed, context),
    locale,
    messages,
  };
  return parser(text, context);
}

/** A segmented field on the reducer, as forms-dom drives one, with its value read as the field reads it. */
function field(
  locale: string,
  fields: Fields = "date",
  extra: Partial<SegmentContext> & { readonly text?: string } = {},
) {
  const layout = dateLayout({ locale, fields }, messages);
  const read = (text: string): ParseResult<string> => {
    switch (fields) {
      case "date":
        return parse(dateParser({ today: () => TODAY }), locale, text);
      case "time":
        return parse(timeParser(), locale, text);
      case "dateTime":
        return parse(dateTimeParser({ today: () => TODAY }), locale, text);
    }
  };
  const write = (value: string): string => {
    switch (fields) {
      case "date":
        return formatDateSegments(layout, value as PlainDate);
      case "time":
        return formatTimeSegments(layout, value as PlainTime);
      case "dateTime":
        return formatDateTimeSegments(layout, value as PlainDateTime);
    }
  };
  const context: SegmentContext = {
    layout,
    reference: (type) => REFERENCE[type] ?? 0,
    pivotYear: (digits) => pivotYear(digits, { today: TODAY }),
    shortcuts: true,
    readWhole: (text) => {
      const result = read(text);
      return result.kind === "value" && result.value !== null
        ? write(result.value)
        : null;
    },
    ...extra,
  };
  let state: SegmentState = idleSegments(extra.text ?? "");
  let last: SegmentStep | null = null;
  const act = (action: SegmentAction): SegmentStep => {
    last = segmentReducer(state, action, context);
    state = last.state;
    return last;
  };
  return {
    layout,
    act,
    focus: (segment = 0) => act({ type: "focus", segment }),
    type: (keys: string) => {
      for (const key of keys) {
        act({ type: "key", text: key });
      }
      return state;
    },
    state: () => state,
    last: () => last,
    value: () => {
      const result = read(state.text);
      return result.kind === "value"
        ? result.value
        : `unreadable: ${result.message}`;
    },
  };
}

/** The segments' text in `layout` for these segment texts, as the field holds them. */
const joined = (layout: DateLayout, ...texts: string[]) =>
  joinSegments(layout, texts);

describe("segmentReducer: focus and typing", () => {
  test("idle, focus a segment: active there, nothing typed, nothing changed", () => {
    const date = field("en-US");
    expect(date.focus(1)).toEqual({
      state: {
        entry: { kind: "active", segment: 1, advanced: false },
        text: "",
      },
      focus: 1,
      source: null,
    });
  });

  test("a digit a segment can take more of starts typing in it", () => {
    const date = field("en-US");
    date.focus();
    expect(date.act({ type: "key", text: "1" })).toEqual({
      state: {
        entry: { kind: "typing", segment: 0, digits: "1" },
        text: joined(date.layout, "1", "", ""),
      },
      focus: 0,
      source: "typing",
    });
  });

  test("a digit that completes a segment finishes it and moves on, advanced", () => {
    const date = field("en-US");
    date.focus();
    expect(date.act({ type: "key", text: "3" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 1, advanced: true },
        text: joined(date.layout, "03", "", ""),
      },
      focus: 1,
      source: "typing",
    });
  });

  test("typing goes on while the digits stay in range and can take more", () => {
    const date = field("en-US");
    date.focus(2);
    date.type("202");
    expect(date.state()).toEqual({
      entry: { kind: "typing", segment: 2, digits: "202" },
      text: joined(date.layout, "", "", "202"),
    });
    date.type("6");
    expect(date.state().text).toBe(joined(date.layout, "", "", "2026"));
    expect(date.state().entry).toEqual({
      kind: "active",
      segment: 2,
      advanced: false,
    });
  });

  test("a digit that would leave the range starts the segment again", () => {
    const date = field("en-US");
    date.focus();
    date.type("13");
    expect(date.state()).toMatchObject({
      entry: { kind: "active", segment: 1, advanced: true },
      text: joined(date.layout, "03", "", ""),
    });
    date.focus(0);
    date.type("00");
    expect(date.state()).toMatchObject({
      entry: { kind: "typing", segment: 0, digits: "0" },
    });
  });

  test("a separator finishes a filled segment and moves on, advanced", () => {
    const date = field("en-US");
    date.focus();
    date.type("1");
    expect(date.act({ type: "key", text: "/" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 1, advanced: true },
        text: joined(date.layout, "01", "", ""),
      },
      source: "typing",
    });
  });

  test("a separator after an advance does nothing, so 3/14 and 314 both work", () => {
    const date = field("en-US");
    date.focus();
    date.type("3");
    expect(date.act({ type: "key", text: "/" })).toMatchObject({
      state: { entry: { kind: "active", segment: 1, advanced: false } },
      source: null,
    });
    date.type("14");
    expect(date.state().text).toBe(joined(date.layout, "03", "14", ""));
  });

  test("a separator in an empty segment that was not advanced to does nothing", () => {
    const date = field("en-US");
    date.focus(1);
    expect(date.act({ type: "key", text: "/" }).source).toBe(null);
    expect(date.state().entry).toEqual({
      kind: "active",
      segment: 1,
      advanced: false,
    });
  });
});

describe("segmentReducer: deleting", () => {
  test("Backspace removes a digit, then empties the segment", () => {
    const date = field("en-US", "date", { text: "03/14/2026" });
    date.focus(2);
    expect(date.act({ type: "backspace" })).toMatchObject({
      state: {
        entry: { kind: "typing", segment: 2, digits: "202" },
        text: joined(date.layout, "03", "14", "202"),
      },
      source: "typing",
    });
    date.act({ type: "backspace" });
    date.act({ type: "backspace" });
    date.act({ type: "backspace" });
    expect(date.state()).toEqual({
      entry: { kind: "active", segment: 2, advanced: false },
      text: joined(date.layout, "03", "14", ""),
    });
  });

  test("Backspace in an empty segment goes to the previous one", () => {
    const date = field("en-US", "date", { text: "03//2026" });
    date.focus(1);
    expect(date.act({ type: "backspace" })).toMatchObject({
      state: { entry: { kind: "active", segment: 0, advanced: false } },
      focus: 0,
      source: null,
    });
  });

  test("Delete empties the segment", () => {
    const date = field("en-US", "date", { text: "03/14/2026" });
    date.focus(1);
    expect(date.act({ type: "delete" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 1, advanced: false },
        text: joined(date.layout, "03", "", "2026"),
      },
      source: "typing",
    });
  });
});

describe("segmentReducer: steps", () => {
  test("ArrowUp and ArrowDown step and wrap; an empty segment starts from the reference", () => {
    const date = field("en-US", "date", { text: "12/31/2026" });
    date.focus(0);
    expect(
      date.act({ type: "step", direction: "up", size: "step" }),
    ).toMatchObject({
      state: {
        entry: { kind: "active", segment: 0, advanced: false },
        text: joined(date.layout, "01", "31", "2026"),
      },
      source: "step",
    });
    const empty = field("en-US");
    empty.focus(1);
    empty.act({ type: "step", direction: "down", size: "step" });
    expect(empty.state().text).toBe(joined(empty.layout, "", "25", ""));
  });

  test("a day steps within its month once the month and year are set", () => {
    const date = field("en-US", "date", { text: "02/28/2026" });
    date.focus(1);
    date.act({ type: "step", direction: "up", size: "step" });
    expect(date.state().text).toBe(joined(date.layout, "02", "01", "2026"));
    const leap = field("en-US", "date", { text: "02/28/2028" });
    leap.focus(1);
    leap.act({ type: "step", direction: "up", size: "step" });
    expect(leap.state().text).toBe(joined(leap.layout, "02", "29", "2028"));
  });

  test("PageUp and PageDown step 10 years, 3 months, 7 days, 10 hours or minutes", () => {
    const date = field("en-US", "date", { text: "11/25/2026" });
    date.focus(0);
    date.act({ type: "step", direction: "up", size: "large" });
    date.act({ type: "move", to: "next" });
    date.act({ type: "step", direction: "up", size: "large" });
    date.act({ type: "move", to: "next" });
    date.act({ type: "step", direction: "down", size: "large" });
    expect(date.state().text).toBe(joined(date.layout, "02", "04", "2016"));
    const time = field("de-DE", "time", { text: "15:05" });
    time.focus(0);
    time.act({ type: "step", direction: "up", size: "large" });
    time.act({ type: "move", to: "next" });
    time.act({ type: "step", direction: "down", size: "large" });
    expect(time.state().text).toBe(joined(time.layout, "1", "55"));
  });

  test("Home and End go to the segment's lowest and highest value", () => {
    const date = field("en-US", "date", { text: "04/15/2026" });
    date.focus(1);
    date.act({ type: "step", direction: "up", size: "edge" });
    expect(date.state().text).toBe(joined(date.layout, "04", "30", "2026"));
    date.act({ type: "step", direction: "down", size: "edge" });
    expect(date.state().text).toBe(joined(date.layout, "04", "01", "2026"));
  });

  test("a step that changes the month clamps the day to its last", () => {
    const date = field("en-US", "date", { text: "01/31/2026" });
    date.focus(0);
    date.act({ type: "step", direction: "up", size: "step" });
    expect(date.state().text).toBe(joined(date.layout, "02", "28", "2026"));
  });

  test("minutes step by minuteStep and snap to it", () => {
    const time = field("de-DE", "time", { text: "15:07", minuteStep: 15 });
    time.focus(1);
    time.act({ type: "step", direction: "up", size: "step" });
    expect(time.state().text).toBe(joined(time.layout, "15", "15"));
    time.act({ type: "step", direction: "down", size: "step" });
    time.act({ type: "step", direction: "down", size: "step" });
    expect(time.state().text).toBe(joined(time.layout, "15", "45"));
  });

  test("a step the field does not allow is not taken; Home and End stop at the limit", () => {
    const max = (texts: readonly string[]) => Number(texts[1] ?? 0) <= 20;
    const date = field("en-US", "date", { text: "03/20/2026", allows: max });
    date.focus(1);
    expect(
      date.act({ type: "step", direction: "up", size: "step" }).source,
    ).toBe(null);
    date.act({ type: "move", to: "previous" });
    date.act({ type: "move", to: "next" });
    date.act({ type: "step", direction: "down", size: "step" });
    date.act({ type: "step", direction: "up", size: "edge" });
    expect(date.state().text).toBe(joined(date.layout, "03", "20", "2026"));
  });
});

describe("segmentReducer: moving, the day period and the free text", () => {
  test("moving finishes the segment: padded, a short year pivoted", () => {
    const date = field("en-US");
    date.focus(2);
    date.type("26");
    expect(date.act({ type: "move", to: "previous" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 1, advanced: false },
        text: joined(date.layout, "", "", "2026"),
      },
      focus: 1,
      source: "typing",
    });
    date.type("1");
    date.act({ type: "move", to: "previous" });
    expect(date.state().text).toBe(joined(date.layout, "", "01", "2026"));
  });

  test("a day period takes its first letter, a or p, and toggles by arrow", () => {
    const time = field("en-US", "time");
    const [am, pm] = time.layout.dayPeriods;
    time.focus(2);
    time.type("p");
    expect(time.state().text).toBe(joined(time.layout, "", "", pm));
    time.act({ type: "step", direction: "up", size: "step" });
    expect(time.state().text).toBe(joined(time.layout, "", "", am));
    time.type("x");
    expect(time.state().text).toBe(joined(time.layout, "", "", am));
  });

  test("a letter or sign in a date segment opens the free text, with the segments to go back to", () => {
    const date = field("en-US", "date", { text: "03//2026" });
    date.focus(1);
    expect(date.act({ type: "key", text: "+" })).toEqual({
      state: {
        entry: { kind: "text", before: joined(date.layout, "03", "", "2026") },
        text: "+",
      },
      focus: "text",
      source: "typing",
    });
    expect(date.act({ type: "textEdit", text: "+3" })).toMatchObject({
      state: { text: "+3" },
      focus: "text",
      source: "typing",
    });
    expect(date.value()).toBe("2026-11-28");
    expect(
      date.act({ type: "textEdit", text: "+3d", source: "paste" }).source,
    ).toBe("paste");
  });

  test("a one-letter text that reads is applied at once, naming what was applied", () => {
    const date = field("en-US");
    date.focus(0);
    expect(date.act({ type: "key", text: "t" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 2, advanced: false },
        text: "11/25/2026",
      },
      focus: 2,
      source: "typing",
      applied: "t",
    });
    expect(date.act({ type: "key", text: "1" })).not.toHaveProperty("applied");
  });

  test("emptying the free text goes back to the segments", () => {
    const date = field("en-US", "date", { text: "03//2026" });
    date.focus(1);
    date.type("+");
    expect(date.act({ type: "textEdit", text: "" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 0, advanced: false },
        text: joined(date.layout, "03", "", "2026"),
      },
      focus: 0,
    });
  });

  test("with shortcuts off, letters and signs do nothing", () => {
    const date = field("en-US", "date", { shortcuts: false });
    date.focus(0);
    expect(date.act({ type: "key", text: "t" }).source).toBe(null);
    expect(date.act({ type: "key", text: "+" }).state.entry.kind).toBe(
      "active",
    );
  });

  test("a time segment opens no free text", () => {
    const time = field("de-DE", "time");
    time.focus(0);
    expect(time.act({ type: "key", text: "t" }).source).toBe(null);
  });
});

describe("segmentReducer: paste and composition", () => {
  test("a paste that reads whole shows the value's segments", () => {
    const date = field("en-US");
    date.focus(1);
    expect(date.act({ type: "paste", text: "March 14, 2026" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 1, advanced: false },
        text: "03/14/2026",
      },
      source: "paste",
    });
  });

  test("a paste of digits that fit the segment is typed into it", () => {
    const date = field("en-US");
    date.focus(0);
    expect(date.act({ type: "paste", text: "12" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 1, advanced: true },
        text: joined(date.layout, "12", "", ""),
      },
      source: "paste",
    });
  });

  test("any other paste is refused", () => {
    const date = field("en-US", "date", { text: "03/14/2026" });
    date.focus(0);
    const before = date.state();
    expect(date.act({ type: "paste", text: "soon" })).toEqual({
      state: before,
      focus: 0,
      source: null,
    });
    expect(date.act({ type: "paste", text: "13" }).source).toBe(null);
  });

  test("a composition owns the segment, then its digits are typed", () => {
    const date = field("ja-JP");
    date.focus(0);
    expect(date.act({ type: "compositionStart" })).toMatchObject({
      state: { entry: { kind: "composing", segment: 0 } },
      source: null,
    });
    expect(date.act({ type: "key", text: "1" }).state.entry.kind).toBe(
      "composing",
    );
    date.act({ type: "compositionEnd", text: "２０２６" });
    date.type("314");
    expect(date.value()).toBe("2026-03-14");
  });
});

describe("segmentReducer: leaving, finishing and outside changes", () => {
  test("leaving finishes the active segment", () => {
    const date = field("en-US", "date", { text: "03/14/" });
    date.focus(2);
    date.type("26");
    expect(date.act({ type: "leave" })).toEqual({
      state: { entry: { kind: "idle" }, text: "03/14/2026" },
      focus: null,
      source: "typing",
    });
    expect(date.act({ type: "leave" }).source).toBe(null);
  });

  test("leaving the free text keeps it for the controller to read", () => {
    const date = field("en-US");
    date.focus(0);
    date.type("+3");
    expect(date.act({ type: "leave" })).toEqual({
      state: { entry: { kind: "idle" }, text: "+3" },
      focus: null,
      source: null,
    });
  });

  test("finish (Enter) pads the segment and stays", () => {
    const date = field("de-DE");
    date.focus(0);
    date.type("14.3.26");
    expect(date.act({ type: "finish" })).toMatchObject({
      state: {
        entry: { kind: "active", segment: 2, advanced: false },
        text: "14.03.2026",
      },
      source: "typing",
    });
  });

  test("free text left in the field goes on in the free-text box when focus returns", () => {
    const date = field("en-US", "date", { text: "+3x" });
    expect(date.focus(0)).toEqual({
      state: { entry: { kind: "text", before: "" }, text: "+3x" },
      focus: "text",
      source: null,
    });
    const active = field("en-US");
    active.focus(0);
    expect(active.act({ type: "outside", text: "+3x" })).toEqual({
      state: { entry: { kind: "text", before: "" }, text: "+3x" },
      focus: "text",
      source: null,
    });
  });

  test("an outside change shows its text and drops the typing buffer", () => {
    const date = field("en-US");
    date.focus(0);
    date.type("1");
    expect(date.act({ type: "outside", text: "03/14/2026" })).toEqual({
      state: {
        entry: { kind: "active", segment: 0, advanced: false },
        text: "03/14/2026",
      },
      focus: 0,
      source: null,
    });
    const free = field("en-US");
    free.focus(0);
    free.type("+3");
    expect(
      free.act({ type: "outside", text: "11/28/2026" }).state.entry,
    ).toEqual({ kind: "active", segment: 2, advanced: false });
    const idle = field("en-US");
    expect(idle.act({ type: "outside", text: "03/14/2026" }).state).toEqual({
      entry: { kind: "idle" },
      text: "03/14/2026",
    });
  });
});

describe("typed dates, per locale", () => {
  // Each row: the locale, the keys typed from the first segment, the value read.
  const TABLE: readonly (readonly [string, Fields, string, string])[] = [
    ["en-US", "date", "3142026", "2026-03-14"],
    ["en-US", "date", "031426\u{0}", "2026-03-14"],
    ["en-GB", "date", "14032026", "2026-03-14"],
    ["de-DE", "date", "14.3.26\u{0}", "2026-03-14"],
    ["fr-FR", "date", "14/3/2026", "2026-03-14"],
    ["ja-JP", "date", "2026314", "2026-03-14"],
    ["ar-EG", "date", "1432026", "2026-03-14"],
    ["he-IL", "date", "1432026", "2026-03-14"],
    ["fa-IR", "date", "2026314", "2026-03-14"],
    ["ko-KR", "date", "2026314", "2026-03-14"],
    ["en-CA", "date", "20260314", "2026-03-14"],
    ["ko-KR", "time", "p305", "15:05"],
    ["fr-CA", "time", "1505", "15:05"],
    ["en-US", "time", "305p", "15:05"],
    ["de-DE", "dateTime", "140320261505", "2026-03-14T15:05"],
  ];

  // U+0000 stands for leaving the segment (Tab, Enter or blur).
  test.each(TABLE)("%s %s %j", (locale, fields, keys, value) => {
    const typed = field(locale, fields);
    typed.focus(0);
    for (const key of keys) {
      if (key === "\u{0}") {
        typed.act({ type: "leave" });
      } else {
        typed.type(key);
      }
    }
    typed.act({ type: "leave" });
    expect(typed.value()).toBe(value);
  });

  test("an Arabic date typed on a Latin keyboard shows the locale's digits", () => {
    const typed = field("ar-EG");
    typed.focus(0);
    typed.type("1432026");
    expect(typed.state().text).toBe(
      formatDateSegments(typed.layout, "2026-03-14"),
    );
  });
});

describe("segmentAria", () => {
  const layout = dateLayout({ locale: "en-US", fields: "dateTime" }, messages);
  const texts = (text: string) => splitSegments(layout, text) ?? [];
  const at = (type: SegmentType) =>
    layout.segments.findIndex((segment) => segment.type === type);

  test("a month reads as its name, a day period as its text, the rest as digits", () => {
    const filled = texts(formatDateTimeSegments(layout, "2026-03-14T15:05"));
    expect(segmentAria(layout, at("month"), filled, "en-US", messages)).toEqual(
      {
        valueNow: 3,
        valueMin: 1,
        valueMax: 12,
        valueText: new Intl.DateTimeFormat("en-US", {
          month: "long",
          timeZone: "UTC",
        }).format(Date.UTC(2026, 2, 1)),
      },
    );
    expect(
      segmentAria(layout, at("dayPeriod"), filled, "en-US", messages),
    ).toMatchObject({ valueNow: 1, valueMin: 0, valueMax: 1 });
    expect(
      segmentAria(layout, at("dayPeriod"), filled, "en-US", messages).valueText,
    ).toBe(layout.dayPeriods[1]);
    expect(segmentAria(layout, at("year"), filled, "en-US", messages)).toEqual({
      valueNow: 2026,
      valueMin: 1,
      valueMax: 9999,
      valueText: "2026",
    });
  });

  test("an empty segment is Empty, and a day's highest follows its month", () => {
    const february = texts(formatDateTimeSegments(layout, "2026-02-14T15:05"));
    expect(
      segmentAria(layout, at("day"), february, "en-US", messages).valueMax,
    ).toBe(28);
    const empty = layout.segments.map(() => "");
    expect(segmentAria(layout, at("day"), empty, "en-US", messages)).toEqual({
      valueNow: null,
      valueMin: 1,
      valueMax: 31,
      valueText: "Empty",
    });
  });
});
