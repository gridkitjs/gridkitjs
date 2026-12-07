import type {
  FormsMessages,
  PickedDays,
  PopupOpenChange,
} from "@gridkitjs/forms-core";
import type {
  CalendarLimitProps,
  CalendarSettings,
} from "../calendar/calendarProps";
import { PopupRangeCalendar } from "../calendar/PopupRangeCalendar";
import { focusedDay } from "../date/DateInput";
import type { SegmentedPicker } from "../picker/useFieldPicker";
import { CalendarIcon } from "../text/parts";

/** What a date range input's picker needs to know. */
export interface DateRangePickerOptions<V> {
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** The days the range calendar shows chosen for the value; `null` when it shows none. */
  readonly selected: (value: V | null) => PickedDays | null;
  /** The value days picked in the range calendar make. */
  readonly toValue: (days: PickedDays) => V;
  /** The days the calendar offers and how it lays out its weeks. */
  readonly calendar: CalendarLimitProps & CalendarSettings;
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
}

/**
 * A date range input's picker: the calendar button, and a popup with a
 * range calendar whose finished range is picked whole, committed and
 * closes the popup.
 */
export function dateRangePicker<V>({
  locale,
  strings,
  selected,
  toValue,
  calendar,
  onOpenChange,
}: DateRangePickerOptions<V>): SegmentedPicker<V> {
  return {
    label: strings.chooseDateRange,
    icon: <CalendarIcon />,
    buttonClassName: "gridkit-forms-calendar-button",
    popupClassName: "gridkit-forms-date-range-popup",
    onOpenChange,
    initialFocus: focusedDay,
    content: (context) => (
      <PopupRangeCalendar
        {...calendar}
        id={context.id}
        selected={selected(context.value)}
        locale={locale}
        strings={strings}
        onChoose={(days, nativeEvent) => {
          context.pick(toValue(days), nativeEvent);
          context.close("picker");
        }}
        setEscapeHandler={context.setEscapeHandler}
      />
    ),
  };
}
