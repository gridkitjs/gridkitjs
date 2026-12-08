import { describe, expect, it, vi } from "vitest";
import {
  firstInvalidHandle,
  focusFirstInvalid,
  registerHandle,
  type DocumentOrder,
} from "./focusFirstInvalid";

/** A stand-in element, placed in the document at `position`. */
function elementAt(position: number): HTMLElement {
  return { position } as unknown as HTMLElement;
}

/** Orders the stand-in elements by their `position`. */
const byPosition: DocumentOrder = (a, b) =>
  (a as unknown as { position: number }).position -
  (b as unknown as { position: number }).position;

function handleAt(position: number | null) {
  return {
    element: position === null ? null : elementAt(position),
    focus: vi.fn(),
  };
}

describe("firstInvalidHandle", () => {
  it("picks the invalid field that comes first in the document, not first registered", () => {
    const quantity = handleAt(2);
    const customer = handleAt(1);
    const delivery = handleAt(3);
    const handles = new Map([
      ["quantity", quantity],
      ["customer", customer],
      ["delivery", delivery],
    ]);

    expect(firstInvalidHandle(handles, () => true, byPosition)).toBe(customer);
    expect(
      firstInvalidHandle(handles, (name) => name !== "customer", byPosition),
    ).toBe(quantity);
  });

  it("skips an input that is not in the page", () => {
    const gone = handleAt(null);
    const delivery = handleAt(3);
    const handles = new Map([
      ["customer", gone],
      ["delivery", delivery],
    ]);

    expect(firstInvalidHandle(handles, () => true, byPosition)).toBe(delivery);
  });

  it("gives null when no field is invalid", () => {
    const handles = new Map([["customer", handleAt(1)]]);

    expect(firstInvalidHandle(handles, () => false, byPosition)).toBeNull();
  });
});

/** A stub form whose fields hold the errors in `errors`. */
function formWith(errors: Record<string, readonly unknown[]>) {
  return {
    store: {},
    getFieldMeta: (name: string) => {
      const fieldErrors = errors[name];
      return fieldErrors === undefined ? undefined : { errors: fieldErrors };
    },
  };
}

describe("focusFirstInvalid", () => {
  it("focuses the only invalid field registered on the form's store", () => {
    const form = formWith({ customer: [], quantity: ["Enter a number"] });
    const customer = handleAt(1);
    const quantity = handleAt(2);
    registerHandle(form, "customer", customer);
    registerHandle(form, "quantity", quantity);

    focusFirstInvalid({ formApi: form as never });

    expect(quantity.focus).toHaveBeenCalledOnce();
    expect(customer.focus).not.toHaveBeenCalled();
  });

  it("does nothing for a form with no bound field", () => {
    expect(() => {
      focusFirstInvalid({ formApi: formWith({}) as never });
    }).not.toThrow();
  });

  it("forgets a handle once it is unregistered, but not a newer one under its name", () => {
    const form = formWith({ quantity: ["Enter a number"] });
    const first = handleAt(1);
    const second = handleAt(1);
    const unregisterFirst = registerHandle(form, "quantity", first);
    const unregisterSecond = registerHandle(form, "quantity", second);

    unregisterFirst();
    focusFirstInvalid({ formApi: form as never });
    expect(second.focus).toHaveBeenCalledOnce();

    unregisterSecond();
    focusFirstInvalid({ formApi: form as never });
    expect(second.focus).toHaveBeenCalledOnce();
    expect(first.focus).not.toHaveBeenCalled();
  });
});
