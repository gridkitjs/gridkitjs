import type { RefCallback } from "react";

/**
 * The visually hidden input that holds the errors of a control that
 * cannot take constraint validation (a button, a list of options), for
 * forms-dom's `attachValidityCarrier`. It is never submitted or reached.
 */
export function ValidityCarrier({
  carrierRef,
  disabled,
  readOnly,
}: {
  readonly carrierRef: RefCallback<HTMLInputElement>;
  readonly disabled: boolean;
  readonly readOnly: boolean;
}) {
  return (
    <input
      ref={carrierRef}
      className="gridkit-forms-sr-only"
      data-gridkit-forms-validity=""
      tabIndex={-1}
      aria-hidden="true"
      disabled={disabled}
      readOnly={readOnly}
    />
  );
}
