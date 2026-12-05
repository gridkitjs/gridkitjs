import {
  createFieldController,
  dateDetails,
  dateFormatter,
  dateLayout,
  dateParser,
  dateParts,
  dateTimeDetails,
  dateTimeFormatter,
  dateTimeParser,
  pivotYear,
  resolveFormsMessages,
  segmentRuns,
  splitSegments,
  timeDetails,
  timeFormatter,
  timeParser,
  type FieldController,
  type FieldOptions,
  type FormatContext,
  type PlainDate,
} from "@gridkitjs/forms-core";
import { attachSegments, type AttachedSegments } from "@gridkitjs/forms-dom";
import {
  Fragment,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
} from "react";
import { EventList, useEventRecorder } from "./EventLog";

export interface SegmentsHarnessProps {
  readonly locale?: string;
  readonly fields?: "date" | "time" | "dateTime";
  readonly dir?: "ltr" | "rtl";
  /** An ISO value of the field's kind. */
  readonly defaultValue?: string | null;
  readonly shortcuts?: boolean;
  /** Today, for shortcuts, the year pivot and where an empty segment steps from. */
  readonly today?: PlainDate;
  /** `onBeforeInput` refuses an edit typing this text. */
  readonly refuse?: string;
}

type AnyController = FieldController<string, object, Event>;

/** Holds the attached segments for the controller's reading and the Detach button. */
function createHandle() {
  let current: AttachedSegments | null = null;
  return {
    get: () => current,
    set: (next: AttachedSegments | null) => {
      current = next;
    },
  };
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * forms-dom's `attachSegments` on a bare group, driven by a forms-core
 * controller with the date, time or date-time reading and details, no
 * forms component: a group labelled "Date" with one spinbutton per
 * segment ("Date month", ...), a free-text box and an "After" field. Every
 * handler call is logged; "value" shows the field's value. "Detach"
 * releases the behaviour and "Set 2026-01-02" sets the value from code.
 */
export default function SegmentsHarness({
  locale = "en-US",
  fields = "date",
  dir,
  defaultValue = null,
  shortcuts = true,
  today = "2026-11-25",
  refuse,
}: SegmentsHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const messages = resolveFormsMessages(undefined, locale);
  const layout = dateLayout({ locale, fields }, messages);
  const [attached] = useState(createHandle);
  const [controller] = useState((): AnyController => {
    const options = {
      today: () => today,
      shortcuts,
      activeSegment: () => {
        const entry = attached.get()?.getState().entry;
        return entry?.kind === "active" || entry?.kind === "typing"
          ? entry.segment
          : null;
      },
    };
    const reading = {
      date: {
        defaultParse: dateParser(options),
        defaultFormat: dateFormatter(),
        details: (
          state: Parameters<typeof dateDetails>[0],
          _previous: unknown,
          cause: Parameters<typeof dateDetails>[1],
        ) => dateDetails(state, cause, { ...options, locale, messages }),
      },
      time: {
        defaultParse: timeParser(),
        defaultFormat: timeFormatter(),
        details: (
          state: Parameters<typeof timeDetails>[0],
          _previous: unknown,
          cause: Parameters<typeof timeDetails>[1],
        ) => timeDetails(state, cause, { locale, messages }),
      },
      dateTime: {
        defaultParse: dateTimeParser(options),
        defaultFormat: dateTimeFormatter(),
        details: (
          state: Parameters<typeof dateTimeDetails>[0],
          _previous: unknown,
          cause: Parameters<typeof dateTimeDetails>[1],
        ) => dateTimeDetails(state, cause, { ...options, locale, messages }),
      },
    }[fields];
    // The three readings share one shape over their own value types; the
    // harness treats each value as its ISO string.
    const fieldOptions = {
      ...reading,
      defaultValue,
      locale,
      messages,
      onFocus: record("onFocus"),
      onBeforeInput: (event: {
        readonly input: { readonly data: string | null } | null;
        preventDefault(): void;
      }) => {
        record("onBeforeInput")(event as never);
        if (refuse !== undefined && event.input?.data === refuse) {
          event.preventDefault();
        }
      },
      onInput: record("onInput"),
      onBeforeChange: record("onBeforeChange"),
      onChange: record("onChange"),
      onValidate: record("onValidate"),
      onBeforeCommit: record("onBeforeCommit"),
      onCommit: record("onCommit"),
      onBlur: record("onBlur"),
    } as unknown as FieldOptions<string, object, Event>;
    return createFieldController(fieldOptions);
  });
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );

  const [group, setGroup] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (group === null) {
      return undefined;
    }
    const format: FormatContext<string> = {
      defaultFormat: () => "",
      locale,
      messages,
      purpose: "edit",
    };
    const handle = attachSegments(group, controller, {
      context: {
        layout,
        reference: (type) => {
          const parts = dateParts(today);
          return type === "year"
            ? parts.year
            : type === "month"
              ? parts.month
              : type === "day"
                ? parts.day
                : 0;
        },
        pivotYear: (digits) => pivotYear(digits, { today }),
        shortcuts,
        readWhole: (text) => {
          const result = controller.read(text);
          return result.kind === "value" && result.value !== null
            ? formatOf(result.value)
            : null;
        },
      },
      locale,
      messages,
    });
    function formatOf(value: string): string {
      const writer = {
        date: dateFormatter(),
        time: timeFormatter(),
        dateTime: dateTimeFormatter(),
      }[fields] as (value: string, context: FormatContext<string>) => string;
      return writer(value, format);
    }
    attached.set(handle);
    return () => {
      handle.detach();
      attached.set(null);
    };
  }, [
    group,
    controller,
    attached,
    layout,
    locale,
    messages,
    today,
    shortcuts,
    fields,
  ]);

  const texts = splitSegments(layout, controller.getText());
  const part = (index: number): ReactNode => {
    const layoutPart = layout.parts[index];
    if (layoutPart === undefined) {
      return null;
    }
    if (layoutPart.kind === "literal") {
      return (
        <span key={index} aria-hidden="true">
          {layoutPart.text}
        </span>
      );
    }
    const segment = layout.segments[layoutPart.index];
    return (
      <input
        key={index}
        data-gridkit-forms-segment={segment?.type}
        role="spinbutton"
        aria-label={`Date ${segment?.label ?? ""}`}
        inputMode={segment?.type === "dayPeriod" ? "text" : "numeric"}
        tabIndex={layoutPart.index === 0 ? 0 : -1}
        placeholder={segment?.placeholder}
        defaultValue={texts?.[layoutPart.index] ?? ""}
        style={{ width: `${String((segment?.width ?? 2) + 1)}ch` }}
      />
    );
  };

  return (
    <div dir={dir}>
      <div ref={setGroup} role="group" aria-label="Date">
        <span data-gridkit-forms-segments="" hidden={texts === null}>
          {segmentRuns(layout, "rtl").map((run, runIndex) =>
            run.leftToRight ? (
              <span key={runIndex} dir="ltr">
                {run.parts.map(part)}
              </span>
            ) : (
              <Fragment key={runIndex}>{run.parts.map(part)}</Fragment>
            ),
          )}
        </span>
        <input
          data-gridkit-forms-segment-text=""
          aria-label="Date"
          hidden={texts !== null}
          defaultValue={texts === null ? controller.getText() : ""}
        />
      </div>
      <label>
        After <input />
      </label>
      <p data-testid="value">{JSON.stringify(state.value)}</p>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => attached.get()?.detach()}
      >
        Detach
      </button>
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          controller.setValue(fields === "time" ? "01:02" : "2026-01-02");
        }}
      >
        Set 2026-01-02
      </button>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}
