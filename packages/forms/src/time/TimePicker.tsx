import {
  setTimeColumn,
  snapTime,
  timeColumns,
  type FormsMessages,
  type PlainTime,
  type PopupCloseReason,
  type TimeColumnsOptions,
} from "@gridkitjs/forms-core";
import { TimeColumns } from "./TimeColumns";

/**
 * What a time input's popup shows: forms-core's time columns for the
 * field's layout, step and limits, and a "Now" button. A choice in a
 * column picks the time with that part set at once and leaves the popup
 * open; Enter closes it, and "Now" picks the time it is now (to the step,
 * within the limits) and closes it.
 */
export function TimePicker({
  id,
  value,
  options,
  strings,
  now,
  onPick,
  close,
}: {
  /** The popup's `id`, the prefix of the options' ids. */
  readonly id: string;
  readonly value: PlainTime | null;
  readonly options: TimeColumnsOptions;
  readonly strings: FormsMessages;
  /** The time it is now, read as "Now" is pressed. */
  readonly now: () => PlainTime;
  readonly onPick: (time: PlainTime, nativeEvent: Event) => void;
  readonly close: (reason: PopupCloseReason) => void;
}) {
  return (
    <>
      <TimeColumns
        id={id}
        columns={timeColumns(value, options)}
        onSet={(type, part, nativeEvent) => {
          onPick(setTimeColumn(value, type, part, options), nativeEvent);
        }}
        onDone={() => {
          close("picker");
        }}
      />
      <div className="gridkit-forms-picker-footer">
        <button
          type="button"
          className="gridkit-forms-picker-action"
          onClick={(event) => {
            onPick(snapTime(now(), options), event.nativeEvent);
            close("picker");
          }}
        >
          {strings.pickerNow}
        </button>
      </div>
    </>
  );
}
