import { rangeFlags, type Range } from "@gridkitjs/forms-core";

/**
 * What a range input submits under `name`: each end it stands for as
 * `name.start` and `name.end`, and each of its flags as `name.<flag>`
 * (a time range's `name.overnight`, `"true"` or `"false"`).
 */
export function RangeHiddenInputs<T extends string, F extends object>({
  name,
  form,
  disabled,
  resolved,
}: {
  readonly name: string | undefined;
  readonly form: string | undefined;
  readonly disabled: boolean;
  /** The ends the value stands for now; `null` when empty. */
  readonly resolved: Range<T, F> | null;
}) {
  if (name === undefined) {
    return null;
  }
  const fields: [string, string][] = [
    ["start", resolved?.start ?? ""],
    ["end", resolved?.end ?? ""],
    ...(resolved === null
      ? []
      : Object.entries(rangeFlags(resolved)).map(
          ([flag, value]): [string, string] => [flag, String(value)],
        )),
  ];
  return fields.map(([field, value]) => (
    <input
      key={field}
      type="hidden"
      name={`${name}.${field}`}
      form={form}
      disabled={disabled}
      value={value}
    />
  ));
}
