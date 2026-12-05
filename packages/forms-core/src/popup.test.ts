import { describe, expect, it } from "vitest";
import { POPUP_CLOSED, popupReducer, type PopupState } from "./popup";

const OPEN: PopupState = { kind: "open", openedBy: "keyboard" };

describe("popupReducer", () => {
  it("opens a closed popup, remembering what opened it", () => {
    expect(
      popupReducer(POPUP_CLOSED, { type: "open", reason: "keyboard" }),
    ).toEqual({
      state: { kind: "open", openedBy: "keyboard" },
      change: { open: true, reason: "keyboard" },
    });
  });

  it("closes an open popup with the reason", () => {
    expect(popupReducer(OPEN, { type: "close", reason: "escape" })).toEqual({
      state: POPUP_CLOSED,
      change: { open: false, reason: "escape" },
    });
  });

  it("changes nothing when opening an open popup or closing a closed one", () => {
    const opened = popupReducer(OPEN, { type: "open", reason: "button" });
    expect(opened.state).toBe(OPEN);
    expect(opened.change).toBeNull();

    const closed = popupReducer(POPUP_CLOSED, {
      type: "close",
      reason: "outside",
    });
    expect(closed.state).toBe(POPUP_CLOSED);
    expect(closed.change).toBeNull();
  });

  it("toggles by its button both ways", () => {
    const opened = popupReducer(POPUP_CLOSED, { type: "toggle" });
    expect(opened).toEqual({
      state: { kind: "open", openedBy: "button" },
      change: { open: true, reason: "button" },
    });
    expect(popupReducer(opened.state, { type: "toggle" })).toEqual({
      state: POPUP_CLOSED,
      change: { open: false, reason: "button" },
    });
  });
});
