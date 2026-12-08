import type { FieldWarnings } from "@gridkitjs/forms";

/** Each field's warnings as `name: text`, separated by semicolons. */
export function describeWarnings(found: readonly FieldWarnings[]): string {
  return found
    .flatMap(({ name, messages }) =>
      messages.map((message) => `${name}: ${message.text}`),
    )
    .join("; ");
}
