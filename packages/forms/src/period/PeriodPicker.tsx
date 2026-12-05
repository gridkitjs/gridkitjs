import {
  comparePeriods,
  formatMonthName,
  formatPeriodPage,
  formatPeriodPlace,
  periodOf,
  periodPage,
  periodPageYears,
  periodParts,
  type FiscalYear,
  type FormsMessages,
  type Period,
  type PeriodGranularity,
  type PlainDate,
} from "@gridkitjs/forms-core";
import { useRef, useState, type KeyboardEvent } from "react";
import { ChevronIcon } from "../calendar/MonthPanel";
import { nextIndex } from "../calendar/MonthsView";
import { classNames } from "../field/parts";

/** What a period input's picker reads. */
export interface PeriodPickerProps<G extends PeriodGranularity> {
  /** The popup's `id`, the prefix of the picker's own ids. */
  readonly id: string;
  readonly granularity: G;
  readonly fiscalYear: FiscalYear;
  /** The period shown chosen, and where focus starts; today's when `null`. */
  readonly selected: Period<G> | null;
  readonly min: Period<G> | undefined;
  readonly max: Period<G> | undefined;
  readonly today: () => PlainDate;
  readonly locale: Intl.LocalesArgument;
  readonly strings: FormsMessages;
  /** A period chosen by click, tap, Enter or Space; never one outside the limits. */
  readonly onChoose: (period: Period<G>, nativeEvent: Event) => void;
}

/** The button that takes focus as a period picker opens: the chosen period, else today's. */
export function focusedPeriod(panel: HTMLElement): HTMLElement | null {
  return panel.querySelector<HTMLElement>(
    '.gridkit-forms-period-picker-grid [tabindex="0"]',
  );
}

/**
 * A period input's picker: a page of periods as a grid of buttons (a
 * year's months, quarters or fiscal periods, three or two to a row, or
 * twelve years) under a header whose buttons move to the year, or the
 * twelve years, before and after. The grid is one Tab stop: the arrows,
 * Home and End move through it, PageUp and PageDown move to the page
 * before and after, and Enter, Space or a click chooses. Periods outside
 * `min` and `max` show disabled; today's is marked.
 */
export function PeriodPicker<G extends PeriodGranularity>({
  id,
  granularity,
  fiscalYear,
  selected,
  min,
  max,
  today,
  locale,
  strings,
  onChoose,
}: PeriodPickerProps<G>) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [current] = useState(() => periodOf(today(), granularity, fiscalYear));
  const start = selected ?? current;
  const [year, setYear] = useState(() => periodParts(start).year);
  const [focusIndex, setFocusIndex] = useState(() =>
    Math.max(periodPage(granularity, year).indexOf(start), 0),
  );
  const page = periodPage(granularity, year);
  const step = periodPageYears(granularity);
  const yearly = step > 1;
  const columns = page.length === 4 ? 2 : 3;
  const shownIndex = Math.min(focusIndex, page.length - 1);
  const titleId = `${id}-title`;
  const title = formatPeriodPage(granularity, year, locale, strings);

  const outside = (period: Period<G>) =>
    (min !== undefined && comparePeriods(period, min) < 0) ||
    (max !== undefined && comparePeriods(period, max) > 0);
  /** Whether the page holding `target` has a period within the limits. */
  const canShow = (target: number) => {
    if (target < 1 || target > 9999) {
      return false;
    }
    return periodPage(granularity, target).some((period) => !outside(period));
  };

  function turn(by: number): boolean {
    const target = year + by * step;
    if (!canShow(target)) {
      return false;
    }
    setYear(target);
    return true;
  }

  function focusButton(index: number) {
    gridRef.current?.querySelectorAll<HTMLElement>("button")[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      turn(event.key === "PageUp" ? -1 : 1);
      return;
    }
    const next = nextIndex(event, shownIndex, page.length, {
      row: columns,
      column: 1,
    });
    if (next !== null) {
      event.preventDefault();
      setFocusIndex(next);
      focusButton(next);
    }
  }

  // A fiscal month shows the calendar month it is beside its number.
  const hint = (period: Period<G>) =>
    granularity === "fiscalMonth"
      ? formatMonthName(
          ((fiscalYear.start + periodParts(period).index - 2) % 12) + 1,
          locale,
          "short",
        )
      : null;

  return (
    <div
      className="gridkit-forms-period-picker"
      role="group"
      aria-labelledby={titleId}
    >
      <div className="gridkit-forms-period-picker-header">
        <button
          type="button"
          className="gridkit-forms-period-picker-nav is-previous"
          aria-label={yearly ? strings.previousYears : strings.previousYear}
          disabled={!canShow(year - step)}
          onClick={() => {
            turn(-1);
          }}
        >
          <ChevronIcon side="start" />
        </button>
        <span
          className="gridkit-forms-period-picker-title"
          id={titleId}
          aria-live="polite"
        >
          {title}
        </span>
        <button
          type="button"
          className="gridkit-forms-period-picker-nav is-next"
          aria-label={yearly ? strings.nextYears : strings.nextYear}
          disabled={!canShow(year + step)}
          onClick={() => {
            turn(1);
          }}
        >
          <ChevronIcon side="end" />
        </button>
      </div>
      <div
        ref={gridRef}
        className={classNames(
          "gridkit-forms-period-picker-grid",
          columns === 2 && "is-two-columns",
        )}
        role="group"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        {page.map((period, index) => {
          const disabled = outside(period);
          const isSelected = period === selected;
          const shownHint = hint(period);
          return (
            // Keyed by place, so the focused button stays as the page turns.
            <button
              key={index}
              type="button"
              className={classNames(
                "gridkit-forms-period-picker-option",
                isSelected && "is-selected",
                period === current && "is-today",
                disabled && "is-disabled",
              )}
              data-gridkit-forms-period={period}
              tabIndex={index === shownIndex ? 0 : -1}
              aria-pressed={isSelected}
              aria-disabled={disabled || undefined}
              onClick={(event) => {
                setFocusIndex(index);
                if (!disabled) {
                  onChoose(period, event.nativeEvent);
                }
              }}
            >
              {formatPeriodPlace(period, locale, strings)}
              {!yearly && (
                <span className="gridkit-forms-sr-only"> {title}</span>
              )}
              {shownHint !== null && (
                <span
                  className="gridkit-forms-period-picker-hint"
                  aria-hidden="true"
                >
                  {shownHint}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
