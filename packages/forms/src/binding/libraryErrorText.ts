/**
 * The text of an error a form library holds, to show as a field's message:
 * a string is its own text, and an object with a string `message` (a
 * react-hook-form `FieldError`, a Standard Schema issue, an `Error`) gives
 * that. Anything else, or an empty text, has none: the field is then
 * marked invalid with no message.
 */
export function libraryErrorText(error: unknown): string | null {
  if (typeof error === "string") {
    return error === "" ? null : error;
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string" &&
    error.message !== ""
  ) {
    return error.message;
  }
  return null;
}
