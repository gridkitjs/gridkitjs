import { describe, expect, it } from "vitest";
import type { FieldMessage } from "../messages/fieldMessage";
import {
  WARNINGS_IDLE,
  warningReducer,
  type WarningCheck,
} from "./warningCheck";

function warning(text: string): FieldMessage {
  return { severity: "warning", text, code: null, source: "validate" };
}

const SHOWN: WarningCheck = { kind: "idle", messages: [warning("Over")] };

describe("warningReducer", () => {
  it("starts a run, keeping the messages shown", () => {
    expect(warningReducer(SHOWN, { type: "start", attempt: 3 })).toEqual({
      kind: "running",
      attempt: 3,
      messages: SHOWN.messages,
    });
  });

  it("a newer start replaces the attempt running", () => {
    const running = warningReducer(SHOWN, { type: "start", attempt: 1 });
    expect(warningReducer(running, { type: "start", attempt: 2 })).toEqual({
      kind: "running",
      attempt: 2,
      messages: SHOWN.messages,
    });
  });

  it("the running attempt's answer becomes the messages shown", () => {
    const running = warningReducer(WARNINGS_IDLE, {
      type: "start",
      attempt: 1,
    });
    const messages = [warning("Over the limit")];
    expect(
      warningReducer(running, { type: "answer", attempt: 1, messages }),
    ).toEqual({ kind: "idle", messages });
  });

  it("ignores an answer of an attempt no longer running", () => {
    const running = warningReducer(WARNINGS_IDLE, {
      type: "start",
      attempt: 2,
    });
    expect(
      warningReducer(running, {
        type: "answer",
        attempt: 1,
        messages: [warning("Stale")],
      }),
    ).toBe(running);
    expect(
      warningReducer(SHOWN, {
        type: "answer",
        attempt: 1,
        messages: [],
      }),
    ).toBe(SHOWN);
  });

  it("keeps the same messages array for an answer that shows the same", () => {
    const running = warningReducer(SHOWN, { type: "start", attempt: 1 });
    const answered = warningReducer(running, {
      type: "answer",
      attempt: 1,
      messages: [warning("Over")],
    });
    expect(answered.messages).toBe(SHOWN.messages);
  });

  it("clears the messages, idle or running", () => {
    expect(warningReducer(SHOWN, { type: "clear" })).toBe(WARNINGS_IDLE);
    const running = warningReducer(SHOWN, { type: "start", attempt: 1 });
    expect(warningReducer(running, { type: "clear" })).toBe(WARNINGS_IDLE);
  });

  it("changes nothing when clearing a field with no warnings", () => {
    const idle: WarningCheck = { kind: "idle", messages: [] };
    expect(warningReducer(idle, { type: "clear" })).toBe(idle);
  });
});
