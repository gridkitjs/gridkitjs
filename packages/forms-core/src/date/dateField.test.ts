import { describe, expect, test } from "vitest";

import type { ChangeCause } from "../field/plan";
import { createFieldState, type FieldState } from "../field/state";
import { defaultFormsMessages as messages } from "../messages/formsMessages";
import { parsed, type FormatContext } from "../parse";
import {
  dateDetails,
  dateFormatter,
  dateTimeDetails,
  dateTimeFormatter,
  instantDetails,
  instantFormatter,
  instantZoneMessage,
  timeDetails,
  timeFormatter,
} from "./dateField";
import { formatDate, formatInstant, formatTime } from "./format";
import type { PlainDate, PlainTime } from "./values";

const TODAY: PlainDate = "2026-11-25";

/** A state holding `value`, showing `text` as typed when given. */
function stateOf<V>(value: V | null, text?: string): FieldState<V> {
  const state = createFieldState<V>(value, []);
  return text === undefined
    ? state
    : {
        ...state,
        draft: { kind: "text", text, reading: parsed(value) },
      };
}

/** A typing cause whose edit happened at `at` in the field's text. */
function typedAt(
  at: number | null,
  source: ChangeCause<null>["source"] = "typing",
): ChangeCause<null> {
  return {
    source,
    nativeEvent: null,
    input: {
      inputType: "insertText",
      data: "1",
      selectionStart: at,
      selectionEnd: at,
      isComposing: false,
    },
  };
}

function formatContext<V>(locale: string): FormatContext<V> {
  return {
    defaultFormat: () => "",
    locale,
    messages,
    purpose: "display",
  };
}

describe("formatters", () => {
  test("write the segments whatever the purpose", () => {
    expect(dateFormatter()("2026-03-14", formatContext("de-DE"))).toBe(
      "14.03.2026",
    );
    expect(
      dateFormatter()("2026-03-14", {
        ...formatContext("de-DE"),
        purpose: "edit",
      }),
    ).toBe("14.03.2026");
    expect(dateFormatter()(null, formatContext("de-DE"))).toBe("");
    expect(timeFormatter()("15:05", formatContext("de-DE"))).toBe("15:05");
    expect(
      dateTimeFormatter()("2026-03-14T15:05", formatContext("ja-JP")),
    ).toBe("2026/03/14 15:05");
    expect(
      instantFormatter({ timeZone: "America/Los_Angeles" })(
        "2026-03-14T22:05:00.000Z",
        formatContext("ja-JP"),
      ),
    ).toBe("2026/03/14 15:05");
  });
});

describe("dateDetails", () => {
  const options = {
    today: () => TODAY,
    locale: "en-US",
    messages,
  } as const;

  test("give the local Date, the display text and nothing typed while showing the value", () => {
    const details = dateDetails(stateOf("2026-03-14"), null, options);
    expect(details).toEqual({
      date: new Date(2026, 2, 14),
      formatted: formatDate("2026-03-14", "en-US"),
      segment: null,
      shortcut: null,
      reading: null,
    });
    expect(dateDetails(stateOf<PlainDate>(null), null, options)).toMatchObject({
      date: null,
      formatted: "",
    });
  });

  test("name the segment an edit was in, from where it happened in the text", () => {
    const state = stateOf<PlainDate>("2026-03-14", "03/14/2026");
    expect(dateDetails(state, typedAt(0), options).segment).toBe("month");
    expect(dateDetails(state, typedAt(3), options).segment).toBe("day");
    expect(dateDetails(state, typedAt(7), options).segment).toBe("year");
    expect(dateDetails(state, typedAt(3, "paste"), options).segment).toBe(null);
    expect(dateDetails(state, typedAt(null), options).segment).toBe(null);
  });

  test("report a shortcut, and how typed text read", () => {
    expect(
      dateDetails(stateOf<PlainDate>("2026-11-28", "+3"), typedAt(2), options),
    ).toMatchObject({
      shortcut: "+3",
      reading: { kind: "shortcut", shortcut: "+3" },
      segment: null,
    });
    expect(
      dateDetails(stateOf<PlainDate>("2026-03-14", "03/14/2026"), null, options)
        .reading,
    ).toEqual({ kind: "segments" });
  });

  test("write display mode's text in the display format given", () => {
    expect(
      dateDetails(stateOf("2026-03-14"), null, {
        ...options,
        displayFormat: { dateStyle: "full" },
      }).formatted,
    ).toBe(formatDate("2026-03-14", "en-US", { dateStyle: "full" }));
  });
});

describe("timeDetails and dateTimeDetails", () => {
  test("time details name the segment and write the time", () => {
    expect(
      timeDetails(stateOf("15:05", "15:05"), typedAt(3), {
        locale: "de-DE",
        messages,
      }),
    ).toEqual({
      formatted: formatTime("15:05", "de-DE"),
      segment: "minute",
      reading: { kind: "segments" },
    });
  });

  test("a local date-time's Date is its wall clock, locally", () => {
    const details = dateTimeDetails(stateOf("2026-03-14T15:05"), null, {
      today: () => TODAY,
      locale: "de-DE",
      messages,
    });
    expect(details.date).toEqual(new Date(2026, 2, 14, 15, 5));
    expect(details.zone).toBe(null);
  });
});

describe("instantDetails", () => {
  const options = {
    today: () => TODAY,
    timeZone: "Europe/Berlin",
    locale: "de-DE",
    messages,
  } as const;

  test("give the exact Date, the text in the zone and the offset", () => {
    const value = "2026-03-14T14:05:00.000Z";
    expect(instantDetails(stateOf(value), null, options)).toMatchObject({
      date: new Date(value),
      formatted: formatInstant(value, "Europe/Berlin", "de-DE"),
      zone: { reading: "exact", offset: "+01:00" },
    });
  });

  test("say a typed wall clock fell in a skipped or a repeated hour", () => {
    expect(
      instantDetails(
        stateOf("2026-03-29T01:30:00.000Z", "29.03.2026, 02:30"),
        null,
        options,
      ).zone,
    ).toEqual({ reading: "skipped", offset: "+02:00" });
    expect(
      instantDetails(
        stateOf("2026-10-25T00:30:00.000Z", "25.10.2026, 02:30"),
        null,
        options,
      ).zone,
    ).toEqual({ reading: "repeated", offset: "+02:00" });
  });
});

describe("instantZoneMessage", () => {
  const options = {
    today: () => TODAY,
    timeZone: "Europe/Berlin",
    locale: "de-DE",
    messages,
  } as const;
  const time = (text: PlainTime) => formatTime(text, "de-DE");

  test("names the hour read in place of a skipped one", () => {
    expect(instantZoneMessage("29.03.2026, 02:30", options)).toBe(
      messages.timeSkipped(time("02:30"), time("03:30")),
    );
  });

  test("names the offset a repeated hour is read with", () => {
    const offset = new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      timeZoneName: "longOffset",
    })
      .formatToParts(new Date("2026-10-25T00:30:00.000Z"))
      .find((part) => part.type === "timeZoneName")?.value;
    expect(instantZoneMessage("25.10.2026, 02:30", options)).toBe(
      messages.timeRepeated(time("02:30"), offset ?? ""),
    );
  });

  test("is null for a plain hour, an offset of its own, or text that is no date", () => {
    expect(instantZoneMessage("14.03.2026, 15:05", options)).toBeNull();
    expect(instantZoneMessage("2026-03-29T02:30:00+01:00", options)).toBeNull();
    expect(instantZoneMessage("14.03.", options)).toBeNull();
  });
});
