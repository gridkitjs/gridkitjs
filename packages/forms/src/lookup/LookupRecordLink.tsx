import type { LookupOption, OptionKey } from "@gridkitjs/forms-core";
import type { MouseEvent as ReactMouseEvent } from "react";
import { keepFocus } from "../text/parts";
import type { LookupOpenRecordEvent } from "./lookupBaseProps";

function OpenIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 7h10v10" />
      <path d="M7 17 17 7" />
    </svg>
  );
}

/**
 * The control after a lookup's code that opens the chosen record: a link
 * to `href`, on whose click `onOpenRecord` runs too, or with no `href` a
 * button that calls `onOpenRecord`. Unlike the picker button it is a Tab
 * stop, since the user goes to it on purpose.
 */
export function LookupRecordLink<K extends OptionKey, R>({
  option,
  href,
  onOpenRecord,
  label,
}: {
  readonly option: LookupOption<K, R>;
  readonly href: string | null;
  readonly onOpenRecord:
    ((event: LookupOpenRecordEvent<K, R>) => void) | undefined;
  /** Its name: `lookupOpenRecord` with the record's code. */
  readonly label: string;
}) {
  const open = (event: ReactMouseEvent): void => {
    onOpenRecord?.({
      option,
      record: option.data ?? null,
      nativeEvent: event.nativeEvent,
    });
  };
  if (href !== null) {
    return (
      <a
        className="gridkit-forms-lookup-record-link"
        href={href}
        aria-label={label}
        title={label}
        onClick={open}
      >
        <OpenIcon />
      </a>
    );
  }
  return (
    <button
      type="button"
      className="gridkit-forms-lookup-record-link"
      aria-label={label}
      title={label}
      // WebKit focuses no button it clicks: the button takes focus itself.
      onMouseDown={(event) => {
        keepFocus(event);
        event.currentTarget.focus();
      }}
      onClick={open}
    >
      <OpenIcon />
    </button>
  );
}
