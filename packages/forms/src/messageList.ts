import type { FieldMessageInput } from "@gridkitjs/forms-core";

// `Array.isArray` does not narrow a readonly array, hence the guard.
function isMessageList(
  message: FieldMessageInput | readonly FieldMessageInput[],
): message is readonly FieldMessageInput[] {
  return Array.isArray(message);
}

/** An app's `message` prop as a list: none, one or several. */
export function messageList(
  message: FieldMessageInput | readonly FieldMessageInput[] | undefined,
): readonly FieldMessageInput[] {
  if (message === undefined) {
    return [];
  }
  return isMessageList(message) ? message : [message];
}
