import { describe, expect, test } from "vitest";

import {
  pickedDays,
  rangePickPreview,
  rangePickReducer,
  type RangePick,
  type RangePickAction,
} from "./rangePick";
import type { PlainDate } from "./values";

// The 15th is disabled.
const selectable = (date: PlainDate) => date !== "2026-03-15";

function run(state: RangePick, ...actions: RangePickAction[]) {
  let current = state;
  let picked = null;
  for (const action of actions) {
    const step = rangePickReducer(current, action, selectable);
    current = step.state;
    picked = step.picked;
  }
  return { state: current, picked };
}

const IDLE: RangePick = { kind: "idle" };
const ANCHORED: RangePick = {
  kind: "anchored",
  anchor: "2026-03-10",
  target: "2026-03-10",
};

describe("rangePickReducer", () => {
  test("a choice anchors, a second finishes the range", () => {
    expect(run(IDLE, { type: "choose", date: "2026-03-10" })).toEqual({
      state: ANCHORED,
      picked: null,
    });
    expect(run(ANCHORED, { type: "choose", date: "2026-03-14" })).toEqual({
      state: IDLE,
      picked: { first: "2026-03-10", last: "2026-03-14" },
    });
  });

  test("an end before the anchor swaps, and one day is a range", () => {
    expect(
      run(ANCHORED, { type: "choose", date: "2026-03-01" }).picked,
    ).toEqual({ first: "2026-03-01", last: "2026-03-10" });
    expect(
      run(ANCHORED, { type: "choose", date: "2026-03-10" }).picked,
    ).toEqual({ first: "2026-03-10", last: "2026-03-10" });
  });

  test("a disabled day is never an end", () => {
    expect(run(IDLE, { type: "choose", date: "2026-03-15" }).state).toBe(IDLE);
    expect(run(ANCHORED, { type: "choose", date: "2026-03-15" }).state).toBe(
      ANCHORED,
    );
    expect(run(IDLE, { type: "press", date: "2026-03-15" }).state).toBe(IDLE);
  });

  test("a preview follows the pointer or focus once anchored", () => {
    const { state } = run(ANCHORED, { type: "preview", date: "2026-03-04" });
    expect(state).toEqual({ ...ANCHORED, target: "2026-03-04" });
    expect(rangePickPreview(state)).toEqual({
      first: "2026-03-04",
      last: "2026-03-10",
    });
    expect(run(IDLE, { type: "preview", date: "2026-03-04" }).state).toBe(IDLE);
    expect(rangePickPreview(IDLE)).toBeNull();
  });

  test("a drag across days picks the range in one gesture", () => {
    const pressed = run(
      IDLE,
      { type: "press", date: "2026-03-10" },
      { type: "preview", date: "2026-03-20" },
    );
    expect(pressed.state).toEqual({
      kind: "dragging",
      anchor: "2026-03-10",
      target: "2026-03-20",
      fromAnchor: false,
    });
    expect(run(pressed.state, { type: "release" })).toEqual({
      state: IDLE,
      picked: { first: "2026-03-10", last: "2026-03-20" },
    });
  });

  test("a press let go where it began anchors, as a click", () => {
    expect(
      run(IDLE, { type: "press", date: "2026-03-10" }, { type: "release" }),
    ).toEqual({ state: ANCHORED, picked: null });
  });

  test("a press once anchored picks the other end, even on the anchor", () => {
    expect(
      run(ANCHORED, { type: "press", date: "2026-03-12" }, { type: "release" })
        .picked,
    ).toEqual({ first: "2026-03-10", last: "2026-03-12" });
    expect(
      run(ANCHORED, { type: "press", date: "2026-03-10" }, { type: "release" })
        .picked,
    ).toEqual({ first: "2026-03-10", last: "2026-03-10" });
  });

  test("a drag let go over a disabled day keeps its anchor", () => {
    expect(
      run(
        IDLE,
        { type: "press", date: "2026-03-10" },
        { type: "preview", date: "2026-03-15" },
        { type: "release" },
      ),
    ).toEqual({
      state: { kind: "anchored", anchor: "2026-03-10", target: "2026-03-15" },
      picked: null,
    });
  });

  test("a lost pointer drops the drag, back to where it began", () => {
    expect(
      run(IDLE, { type: "press", date: "2026-03-10" }, { type: "lose" }).state,
    ).toEqual(IDLE);
    expect(
      run(ANCHORED, { type: "press", date: "2026-03-12" }, { type: "lose" })
        .state,
    ).toEqual(ANCHORED);
    expect(run(ANCHORED, { type: "lose" }).state).toBe(ANCHORED);
  });

  test("Escape drops a range in progress", () => {
    expect(run(ANCHORED, { type: "cancel" }).state).toEqual(IDLE);
    expect(run(IDLE, { type: "cancel" }).state).toBe(IDLE);
  });

  test("a choice or a second press while dragging, and a release with no press, do nothing", () => {
    const dragging = run(IDLE, { type: "press", date: "2026-03-10" }).state;
    expect(run(dragging, { type: "choose", date: "2026-03-12" }).state).toBe(
      dragging,
    );
    expect(run(dragging, { type: "press", date: "2026-03-12" }).state).toBe(
      dragging,
    );
    expect(run(ANCHORED, { type: "release" }).state).toBe(ANCHORED);
  });
});

describe("pickedDays", () => {
  test("orders the ends", () => {
    expect(pickedDays("2026-03-14", "2026-03-01")).toEqual({
      first: "2026-03-01",
      last: "2026-03-14",
    });
  });
});
