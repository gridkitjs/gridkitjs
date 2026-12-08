import type { InputHandle } from "@gridkitjs/forms";
import type { AnyFormApi } from "@tanstack/react-form";

/** A bound input's handle, whatever its value. */
type Handle = Pick<InputHandle<unknown>, "element" | "focus">;

/** Orders two nodes as they come in the document: negative when `a` comes first. */
export type DocumentOrder = (a: Node, b: Node) => number;

function compareDocumentOrder(a: Node, b: Node): number {
  if (a === b) {
    return 0;
  }
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    ? -1
    : 1;
}

// Keyed by the form's store: `useForm` returns a copy of the form, while
// `onSubmitInvalid` receives the form itself, and the store is the one
// object both hold.
let registries: WeakMap<object, Map<string, Handle>> | undefined;

function handlesOf(store: object): Map<string, Handle> {
  registries ??= new WeakMap();
  let handles = registries.get(store);
  if (handles === undefined) {
    handles = new Map();
    registries.set(store, handles);
  }
  return handles;
}

/**
 * Registers a bound input's handle under its field's name, for
 * `focusFirstInvalid`; returns what removes it again.
 */
export function registerHandle(
  form: { readonly store: object },
  name: string,
  handle: Handle,
): () => void {
  const handles = handlesOf(form.store);
  handles.set(name, handle);
  return () => {
    if (handles.get(name) === handle) {
      handles.delete(name);
    }
  };
}

/**
 * The handle that comes first in the document among those whose field is
 * invalid, skipping any whose input is not in the page; `null` when none.
 */
export function firstInvalidHandle(
  handles: ReadonlyMap<string, Handle>,
  invalid: (name: string) => boolean,
  order: DocumentOrder = compareDocumentOrder,
): Handle | null {
  let first: { readonly handle: Handle; readonly element: Node } | null = null;
  for (const [name, handle] of handles) {
    const { element } = handle;
    if (element === null || !invalid(name)) {
      continue;
    }
    if (first === null || order(element, first.element) < 0) {
      first = { handle, element };
    }
  }
  return first?.handle ?? null;
}

/**
 * Focuses the first bound field with an error, in document order, opening
 * a collapsed `FormSection` around it first. Pass it as `useForm`'s
 * `onSubmitInvalid`, since TanStack Form leaves focus to the app. It reads
 * the form's errors rather than the page's, which React may not have drawn
 * yet when `onSubmitInvalid` runs.
 */
export function focusFirstInvalid({
  formApi,
}: {
  readonly formApi: Pick<AnyFormApi, "store" | "getFieldMeta">;
}): void {
  const handles = registries?.get(formApi.store);
  if (handles === undefined) {
    return;
  }
  firstInvalidHandle(
    handles,
    (name) => (formApi.getFieldMeta(name)?.errors.length ?? 0) > 0,
  )?.focus();
}
