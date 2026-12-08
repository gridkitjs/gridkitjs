import type { Control, FieldValues, Resolver } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import { warnUnwrappedResolver } from "./dev";
import { withInputErrors } from "./withInputErrors";

const resolver: Resolver = (values: FieldValues) => ({ values, errors: {} });

/** A form's `control`, as far as the warning reads it. */
function controlWith(options: { resolver?: Resolver }): Control {
  return { _options: options } as unknown as Control;
}

describe("warnUnwrappedResolver", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("warns once per form whose resolver withInputErrors did not wrap", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const control = controlWith({ resolver });

    warnUnwrappedResolver(control);
    warnUnwrappedResolver(control);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toContain("withInputErrors(resolver)");

    warnUnwrappedResolver(controlWith({ resolver }));
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("is quiet for a wrapped resolver, and for a form with none", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    warnUnwrappedResolver(controlWith({ resolver: withInputErrors(resolver) }));
    warnUnwrappedResolver(controlWith({}));
    expect(warn).not.toHaveBeenCalled();
  });
});
