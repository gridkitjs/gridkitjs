import { describe, expect, test } from "vitest";

import { createGridController } from "../controller/createGridController";
import { inTimeZone } from "../testing/inTimeZone";
import type { FilterState } from "../types";
import { isoDate, parseLocalDate, toDate } from "./dates";

describe("toDate", () => {
  test("reads a day without a time as that local day", () => {
    expect(toDate("2024-03-01")).toEqual(new Date(2024, 2, 1));
    expect(toDate(" 2024-03-01 ")).toEqual(new Date(2024, 2, 1));
  });

  test("reads a Date and any other date string as Date does", () => {
    const date = new Date(2024, 2, 1, 9);
    expect(toDate(date)).toBe(date);
    expect(toDate("2024-03-01T09:00:00Z")).toEqual(
      new Date("2024-03-01T09:00:00Z"),
    );
    expect(toDate("2024-03-01T09:30")).toEqual(new Date(2024, 2, 1, 9, 30));
  });

  test("reads anything else as no date", () => {
    expect(toDate("soon")).toBeUndefined();
    expect(toDate("2024-02-30")).toBeUndefined();
    expect(toDate(12)).toBeUndefined();
    expect(toDate(new Date(Number.NaN))).toBeUndefined();
  });
});

describe("isoDate", () => {
  test("reads an ISO day or moment as toDate does", () => {
    expect(isoDate("2024-03-01")).toEqual(new Date(2024, 2, 1));
    expect(isoDate("2024-03-01T09:30")).toEqual(new Date(2024, 2, 1, 9, 30));
    expect(isoDate("2024-03-01T09:30:00.000Z")).toEqual(
      new Date("2024-03-01T09:30:00.000Z"),
    );
    expect(isoDate("2024-03-01T09:30:00+02:00")).toEqual(
      new Date("2024-03-01T07:30:00Z"),
    );
  });

  test("reads any other string as nothing, even one Date would read", () => {
    expect(isoDate("March 1, 2024")).toBeUndefined();
    expect(isoDate("2024")).toBeUndefined();
    expect(isoDate("2024-02-30")).toBeUndefined();
  });
});

describe("parseLocalDate", () => {
  test("reads a day or a moment without an offset as local", () => {
    expect(parseLocalDate("2024-03-01")).toEqual(new Date(2024, 2, 1));
    expect(parseLocalDate("2024-03-01T09:30:15.250")).toEqual(
      new Date(2024, 2, 1, 9, 30, 15, 250),
    );
  });

  test("reads a day or a time that does not exist as nothing", () => {
    expect(parseLocalDate("2024-02-30")).toBeUndefined();
    expect(parseLocalDate("2024-03-01T24:00")).toBeUndefined();
    expect(parseLocalDate("2024-03-01Z")).toBeUndefined();
  });
});

describe("a day without a time, in every zone", () => {
  interface DueRow {
    Id: number;
    Due: string | Date;
  }

  const zones = ["Europe/Skopje", "America/Los_Angeles", "UTC"] as const;

  function grid(dues: readonly (string | Date)[]) {
    return createGridController<DueRow>({
      dataSource: dues.map((Due, index) => ({ Id: index + 1, Due })),
      getRowId: (row) => String(row.Id),
      columns: [{ field: "Due", type: "date" }],
    });
  }

  function filtered(
    dues: readonly (string | Date)[],
    filter: FilterState<DueRow>,
  ): readonly string[] {
    const controller = grid(dues);
    controller.setFilter(filter);
    return controller.getView().rows.map((entry) => entry.rowId);
  }

  /** Local midnight on 27 February to 3 March 2026, ids 1 to 5. */
  function localDays(): Date[] {
    return [27, 28, 29, 30, 31].map((day) => new Date(2026, 1, day));
  }

  test.each(zones)("sorts among local times as that day in %s", (zone) => {
    inTimeZone(zone, () => {
      const controller = grid([
        "2026-03-01T08:00",
        "2026-03-01",
        "2026-02-28T20:00",
      ]);
      controller.setColumnSort([{ columnId: "Due", direction: "asc" }]);

      expect(controller.getView().rows.map((entry) => entry.rowId)).toEqual([
        "3",
        "2",
        "1",
      ]);
    });
  });

  test.each(zones)("groups in the order of its local day in %s", (zone) => {
    inTimeZone(zone, () => {
      const controller = createGridController<DueRow>({
        dataSource: [
          { Id: 1, Due: "2026-03-01T08:00" },
          { Id: 2, Due: "2026-03-01" },
          { Id: 3, Due: "2026-02-28T20:00" },
        ],
        getRowId: (row) => String(row.Id),
        columns: [{ field: "Due", type: "date" }],
        defaultGroupBy: [{ columnId: "Due" }],
      });
      const groups = controller
        .getView()
        .pageRows.flatMap((entry) =>
          entry.kind === "group" ? [entry.value] : [],
        );

      expect(groups).toEqual([
        "2026-02-28T20:00",
        "2026-03-01",
        "2026-03-01T08:00",
      ]);
    });
  });

  test.each(zones)("as an eq operand matches that local day in %s", (zone) => {
    inTimeZone(zone, () => {
      expect(
        filtered(localDays(), [
          {
            kind: "operator",
            columnId: "Due",
            operator: "eq",
            value: "2026-03-01",
          },
        ]),
      ).toEqual(["3"]);
    });
  });

  test.each(zones)("as a cell equals that local day in %s", (zone) => {
    inTimeZone(zone, () => {
      expect(
        filtered(
          ["2026-02-28", "2026-03-01", "2026-03-02"],
          [
            {
              kind: "operator",
              columnId: "Due",
              operator: "eq",
              value: new Date(2026, 2, 1),
            },
          ],
        ),
      ).toEqual(["2"]);
    });
  });

  test.each(zones)("bounds between by local days in %s", (zone) => {
    inTimeZone(zone, () => {
      expect(
        filtered(localDays(), [
          {
            kind: "operator",
            columnId: "Due",
            operator: "between",
            value: ["2026-02-28", "2026-03-01"],
          },
        ]),
      ).toEqual(["2", "3"]);
    });
  });

  test.each(zones)("matches in by local day, either way in %s", (zone) => {
    inTimeZone(zone, () => {
      expect(
        filtered(localDays(), [
          {
            kind: "operator",
            columnId: "Due",
            operator: "in",
            value: ["2026-03-01", "2026-03-03"],
          },
        ]),
      ).toEqual(["3", "5"]);
      expect(
        filtered(
          ["2026-02-28", "2026-03-01"],
          [
            {
              kind: "operator",
              columnId: "Due",
              operator: "in",
              value: [new Date(2026, 2, 1)],
            },
          ],
        ),
      ).toEqual(["2"]);
    });
  });
});
