import type { Mode } from "react-hook-form";

/** The modes a form validates by, as `useForm` was given them. */
export interface ValidationModes {
  readonly mode?: Mode | undefined;
  readonly reValidateMode?: Exclude<Mode, "onTouched" | "all"> | undefined;
}

/**
 * The field event that makes react-hook-form validate a field under its
 * modes now, or `null` when only a submit does. The library offers no
 * field `trigger` through `control`, so the binding revalidates by handing
 * the field its own value again (`"change"`) or a blur (`"blur"`), which
 * validate exactly when the form's mode says they do.
 */
export function revalidateEvent(
  { mode = "onSubmit", reValidateMode = "onChange" }: ValidationModes,
  submitted: boolean,
): "change" | "blur" | null {
  if (mode === "all") {
    return "change";
  }
  if (!submitted && mode === "onTouched") {
    return "blur";
  }
  switch (submitted ? reValidateMode : mode) {
    case "onChange":
      return "change";
    case "onBlur":
      return "blur";
    default:
      return null;
  }
}
