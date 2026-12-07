import { describe, expect, it } from "vitest";
import { revalidateEvent } from "./revalidate";

describe("revalidateEvent", () => {
  it("validates nothing before a submit in the default onSubmit mode", () => {
    expect(revalidateEvent({}, false)).toBeNull();
  });

  it("follows reValidateMode once submitted, onChange by default", () => {
    expect(revalidateEvent({}, true)).toBe("change");
    expect(revalidateEvent({ reValidateMode: "onBlur" }, true)).toBe("blur");
    expect(revalidateEvent({ reValidateMode: "onSubmit" }, true)).toBeNull();
  });

  it("follows mode before a submit", () => {
    expect(revalidateEvent({ mode: "onChange" }, false)).toBe("change");
    expect(revalidateEvent({ mode: "onBlur" }, false)).toBe("blur");
    expect(revalidateEvent({ mode: "onTouched" }, false)).toBe("blur");
  });

  it("validates on any event in all mode", () => {
    expect(
      revalidateEvent({ mode: "all", reValidateMode: "onSubmit" }, true),
    ).toBe("change");
    expect(revalidateEvent({ mode: "all" }, false)).toBe("change");
  });
});
