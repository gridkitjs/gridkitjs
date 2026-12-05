import { describe, expect, test } from "vitest";

import type { PlainDateTime } from "./values";
import {
  exactInstantOf,
  instantOf,
  isTimeZone,
  nowIn,
  offsetOf,
  startOfDayIn,
  todayIn,
  wallClockOf,
  type TimeZoneDisambiguation,
} from "./zone";

const BERLIN = "Europe/Berlin";
const LOS_ANGELES = "America/Los_Angeles";

describe("zones", () => {
  test("isTimeZone knows Intl's zones", () => {
    expect(isTimeZone(BERLIN)).toBe(true);
    expect(isTimeZone("UTC")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
  });

  test("offsetOf reads the offset at a moment", () => {
    expect(offsetOf("2026-01-15T12:00:00.000Z", BERLIN)).toBe("+01:00");
    expect(offsetOf("2026-07-15T12:00:00.000Z", BERLIN)).toBe("+02:00");
    expect(offsetOf("2026-01-15T12:00:00.000Z", LOS_ANGELES)).toBe("-08:00");
    expect(offsetOf("2026-07-15T12:00:00.000Z", LOS_ANGELES)).toBe("-07:00");
    expect(offsetOf("2026-07-15T12:00:00.000Z", "Asia/Kolkata")).toBe("+05:30");
    expect(offsetOf("2026-07-15T12:00:00.000Z", "UTC")).toBe("+00:00");
  });

  test("wallClockOf shows a moment in a zone", () => {
    expect(wallClockOf("2026-03-14T14:05:00.000Z", BERLIN)).toBe(
      "2026-03-14T15:05",
    );
    expect(wallClockOf("2026-03-14T22:05:09.250Z", LOS_ANGELES)).toBe(
      "2026-03-14T15:05:09.250",
    );
  });

  test("todayIn and nowIn near midnight, either side of UTC", () => {
    const lateInUtc = Date.parse("2026-11-25T23:30:00Z");
    expect(todayIn(BERLIN, lateInUtc)).toBe("2026-11-26");
    expect(todayIn(LOS_ANGELES, lateInUtc)).toBe("2026-11-25");
    const earlyInUtc = Date.parse("2026-11-26T07:30:00Z");
    expect(todayIn(LOS_ANGELES, earlyInUtc)).toBe("2026-11-25");
    expect(nowIn(LOS_ANGELES, earlyInUtc)).toBe("2026-11-25T23:30");
    expect(todayIn(BERLIN, earlyInUtc)).toBe("2026-11-26");
  });
});

describe("instantOf", () => {
  type Row = readonly [
    zone: string,
    typed: PlainDateTime,
    disambiguation: TimeZoneDisambiguation,
    expected: string,
  ];

  // Each answer is `kind instant`, with the wall clock read for a skipped hour.
  const rows: readonly Row[] = [
    [
      BERLIN,
      "2026-03-29T02:30",
      "compatible",
      "skipped 2026-03-29T01:30:00.000Z 2026-03-29T03:30",
    ],
    [
      BERLIN,
      "2026-03-29T02:30",
      "earlier",
      "skipped 2026-03-29T00:30:00.000Z 2026-03-29T01:30",
    ],
    [
      BERLIN,
      "2026-03-29T02:30",
      "later",
      "skipped 2026-03-29T01:30:00.000Z 2026-03-29T03:30",
    ],
    [BERLIN, "2026-03-29T02:30", "reject", "rejected skipped"],
    [
      BERLIN,
      "2026-10-25T02:30",
      "compatible",
      "repeated 2026-10-25T00:30:00.000Z",
    ],
    [
      BERLIN,
      "2026-10-25T02:30",
      "earlier",
      "repeated 2026-10-25T00:30:00.000Z",
    ],
    [BERLIN, "2026-10-25T02:30", "later", "repeated 2026-10-25T01:30:00.000Z"],
    [BERLIN, "2026-10-25T02:30", "reject", "rejected repeated"],
    [
      LOS_ANGELES,
      "2026-03-08T02:30",
      "compatible",
      "skipped 2026-03-08T10:30:00.000Z 2026-03-08T03:30",
    ],
    [
      LOS_ANGELES,
      "2026-03-08T02:30",
      "earlier",
      "skipped 2026-03-08T09:30:00.000Z 2026-03-08T01:30",
    ],
    [
      LOS_ANGELES,
      "2026-03-08T02:30",
      "later",
      "skipped 2026-03-08T10:30:00.000Z 2026-03-08T03:30",
    ],
    [LOS_ANGELES, "2026-03-08T02:30", "reject", "rejected skipped"],
    [
      LOS_ANGELES,
      "2026-11-01T01:30",
      "compatible",
      "repeated 2026-11-01T08:30:00.000Z",
    ],
    [
      LOS_ANGELES,
      "2026-11-01T01:30",
      "earlier",
      "repeated 2026-11-01T08:30:00.000Z",
    ],
    [
      LOS_ANGELES,
      "2026-11-01T01:30",
      "later",
      "repeated 2026-11-01T09:30:00.000Z",
    ],
    [LOS_ANGELES, "2026-11-01T01:30", "reject", "rejected repeated"],
    [
      BERLIN,
      "2026-03-14T15:05",
      "compatible",
      "exact 2026-03-14T14:05:00.000Z",
    ],
    [BERLIN, "2026-03-14T15:05", "reject", "exact 2026-03-14T14:05:00.000Z"],
    [
      LOS_ANGELES,
      "2026-03-14T15:05",
      "compatible",
      "exact 2026-03-14T22:05:00.000Z",
    ],
    [
      LOS_ANGELES,
      "2026-03-14T15:05",
      "later",
      "exact 2026-03-14T22:05:00.000Z",
    ],
    [
      "America/Sao_Paulo",
      "2018-11-04T00:00",
      "compatible",
      "skipped 2018-11-04T03:00:00.000Z 2018-11-04T01:00",
    ],
    [
      "America/Sao_Paulo",
      "2018-11-04T00:00",
      "earlier",
      "skipped 2018-11-04T02:00:00.000Z 2018-11-03T23:00",
    ],
    ["America/Sao_Paulo", "2018-11-04T00:00", "reject", "rejected skipped"],
    [
      "Pacific/Apia",
      "2011-12-30T00:00",
      "compatible",
      "skipped 2011-12-30T10:00:00.000Z 2011-12-31T00:00",
    ],
    [
      "Pacific/Apia",
      "2011-12-30T00:00",
      "earlier",
      "skipped 2011-12-29T10:00:00.000Z 2011-12-29T00:00",
    ],
    [
      "Pacific/Apia",
      "2011-12-30T00:00",
      "later",
      "skipped 2011-12-30T10:00:00.000Z 2011-12-31T00:00",
    ],
    [
      "Asia/Kolkata",
      "2026-03-14T15:05",
      "compatible",
      "exact 2026-03-14T09:35:00.000Z",
    ],
    ["UTC", "2026-03-14T15:05", "compatible", "exact 2026-03-14T15:05:00.000Z"],
  ];

  test.each(rows)("%s %s %s", (zone, typed, disambiguation, expected) => {
    const reading = instantOf(typed, zone, disambiguation);
    const answer =
      reading.kind === "rejected"
        ? `rejected ${reading.reason}`
        : reading.kind === "skipped"
          ? `skipped ${reading.instant} ${reading.wallClock}`
          : `${reading.kind} ${reading.instant}`;
    expect(answer).toBe(expected);
  });

  test("a repeated hour names the other moment", () => {
    expect(instantOf("2026-10-25T02:30", BERLIN)).toEqual({
      kind: "repeated",
      instant: "2026-10-25T00:30:00.000Z",
      other: "2026-10-25T01:30:00.000Z",
    });
    expect(instantOf("2026-10-25T02:30", BERLIN, "later")).toEqual({
      kind: "repeated",
      instant: "2026-10-25T01:30:00.000Z",
      other: "2026-10-25T00:30:00.000Z",
    });
  });

  test("exactInstantOf reads a refused wall clock as compatible", () => {
    expect(exactInstantOf("2026-03-29T02:30", BERLIN, "reject")).toBe(
      "2026-03-29T01:30:00.000Z",
    );
    expect(exactInstantOf("2026-10-25T02:30", BERLIN, "later")).toBe(
      "2026-10-25T01:30:00.000Z",
    );
  });
});

describe("startOfDayIn", () => {
  test("is midnight, or the first moment after a skipped one", () => {
    expect(startOfDayIn("2026-03-29", BERLIN)).toBe("2026-03-28T23:00:00.000Z");
    expect(startOfDayIn("2026-03-30", BERLIN)).toBe("2026-03-29T22:00:00.000Z");
    expect(startOfDayIn("2026-03-08", LOS_ANGELES)).toBe(
      "2026-03-08T08:00:00.000Z",
    );
    expect(startOfDayIn("2018-11-04", "America/Sao_Paulo")).toBe(
      "2018-11-04T03:00:00.000Z",
    );
  });
});
