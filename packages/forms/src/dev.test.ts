import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const MARKER = Symbol.for("@gridkitjs/forms");
const page = globalThis as Record<symbol, unknown>;

/** A fresh copy of the module, as a second copy of the package would load it. */
async function loadCopy(): Promise<typeof import("./dev")> {
  vi.resetModules();
  return import("./dev");
}

describe("noteCopy", () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    Reflect.deleteProperty(page, MARKER);
    warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(page, MARKER);
  });

  it("stays quiet for one copy, however often it draws", async () => {
    const copy = await loadCopy();
    copy.noteCopy();
    copy.noteCopy();
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns once when a second copy draws", async () => {
    const first = await loadCopy();
    first.noteCopy();
    const second = await loadCopy();
    second.noteCopy();
    second.noteCopy();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/^@gridkitjs\/forms: a second copy/),
    );
  });
});
