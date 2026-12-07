import { useState } from "react";
import type { InputHandle } from "../useFieldInput";

/**
 * The error a bound input holds now, for a form library's validation to
 * report: `error()` is its handle's `getError()`, or `null` before the
 * input is in the page. One stable object per binding.
 */
export interface InputCheck {
  readonly error: () => string | null;
}

/** Where each check finds its input's handle, which `useFieldBinding` points at it. */
interface HandleSlot {
  current: InputHandle<unknown> | null;
}

let slots: WeakMap<InputCheck, HandleSlot> | undefined;

function slotsByCheck(): WeakMap<InputCheck, HandleSlot> {
  slots ??= new WeakMap();
  return slots;
}

/**
 * The input check of one binding, made before the library is called (a
 * library's validation rules need it first) and handed to
 * `useFieldBinding`, which points it at the input's handle.
 */
export function useInputCheck(): InputCheck {
  const [check] = useState(() => {
    const slot: HandleSlot = { current: null };
    const made: InputCheck = { error: () => slot.current?.getError() ?? null };
    slotsByCheck().set(made, slot);
    return made;
  });
  return check;
}

/**
 * Points `check` at `handle`, or at nothing. A check not made by
 * `useInputCheck` has no slot and keeps answering `null`.
 */
export function attachCheck(
  check: InputCheck,
  handle: InputHandle<unknown> | null,
): void {
  const slot = slotsByCheck().get(check);
  if (slot !== undefined) {
    slot.current = handle;
  }
}

/** The handle `check` reads, while its input is in the page. */
export function checkedHandle(check: InputCheck): InputHandle<unknown> | null {
  return slotsByCheck().get(check)?.current ?? null;
}
