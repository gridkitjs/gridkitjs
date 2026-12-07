import { useMemo } from "react";
import type {
  HighlightChangeEvent,
  LoadErrorEvent,
  OptionKey,
  PopupOpenChange,
  QueryChangeEvent,
} from "@gridkitjs/forms";
import type { CodeMatchKind, LookupOption } from "@gridkitjs/forms-lookup";
import { useEventReporter, type ReportedEvent } from "../../forms/eventLog";

/** A field event as the log reads it, with the lookup's `match`. */
type LookupEvent = ReportedEvent & {
  readonly text: string;
  readonly match: CodeMatchKind | null;
};

/**
 * Handlers that report every event of a `Lookup` to the log under
 * `component`, with one value or several; `onChange` adds how the typed
 * code matched to its text. Spread them on the lookup, and call one from
 * a handler of the demo's own to keep it logged.
 */
export function useLookupLog<K extends OptionKey = number, F = undefined>(
  component: string,
) {
  const reporter = useEventReporter(component);
  return useMemo(
    () => ({
      onFocus: reporter("onFocus"),
      onInput: reporter("onInput"),
      onBeforeChange: reporter("onBeforeChange"),
      onChange: (event: LookupEvent) => {
        reporter("onChange")({
          ...event,
          text: `${event.text} (${event.match ?? "no code read"})`,
        });
      },
      onValidate: reporter("onValidate"),
      onBeforeCommit: reporter("onBeforeCommit"),
      onCommit: reporter("onCommit"),
      onBlur: reporter("onBlur"),
      onClear: (event: { readonly nativeEvent: Event | null }) => {
        reporter("onClear")({
          value: null,
          text: "",
          nativeEvent: event.nativeEvent,
        });
      },
      onOpenChange: (change: PopupOpenChange) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      },
      onQueryChange: (event: QueryChangeEvent<Event>) => {
        reporter("onQueryChange")({
          value: event.query,
          previousValue: event.previousQuery,
          source: event.source,
          nativeEvent: event.nativeEvent,
        });
      },
      onHighlightChange: (
        event: HighlightChangeEvent<LookupOption<K>, Event>,
      ) => {
        reporter("onHighlightChange")({
          value: event.option?.value ?? null,
          text: event.option?.label ?? "",
          source: event.by,
        });
      },
      onLoadError: (event: LoadErrorEvent<F>) => {
        reporter("onLoadError")({
          value: event.query.text,
          text: String(event.error),
        });
      },
    }),
    [reporter],
  );
}
