import type { FieldMessageInput } from "../messages/fieldMessage";
import type {
  ValidationResult,
  Validator,
  ValidatorContext,
} from "../validation/validators";
import {
  rangeSpan,
  resolveRange,
  shownEnd,
  type Range,
  type RangeBounds,
  type RangeKind,
  type RangeValue,
} from "./range";

/** Writes a span for a message: "10", "14 days". */
export type SpanFormatter<S> = (span: S, context: ValidatorContext) => string;

/**
 * A range shorter than `minSpan`, measured by the kind, is
 * `messages.rangeTooShort`, with `minSpan` written by `formatSpan`.
 * `context` gives the kind's context when the rule runs. A range with an
 * open end, and `null`, pass.
 */
export function minSpanRule<T, F extends object, S, C, R>(
  kind: RangeKind<T, F, S, C, R>,
  minSpan: S,
  context: () => C,
  formatSpan: SpanFormatter<S>,
): Validator<Range<T, F>> {
  return (range, validator) => {
    const span = range === null ? null : rangeSpan(kind, range, context());
    return span !== null && kind.compareSpans(span, minSpan) < 0
      ? {
          text: validator.messages.rangeTooShort(
            formatSpan(minSpan, validator),
          ),
          code: "rangeTooShort",
        }
      : null;
  };
}

/** A range longer than `maxSpan` is `messages.rangeTooLong`; otherwise as `minSpanRule`. */
export function maxSpanRule<T, F extends object, S, C, R>(
  kind: RangeKind<T, F, S, C, R>,
  maxSpan: S,
  context: () => C,
  formatSpan: SpanFormatter<S>,
): Validator<Range<T, F>> {
  return (range, validator) => {
    const span = range === null ? null : rangeSpan(kind, range, context());
    return span !== null && kind.compareSpans(span, maxSpan) > 0
      ? {
          text: validator.messages.rangeTooLong(formatSpan(maxSpan, validator)),
          code: "rangeTooLong",
        }
      : null;
  };
}

// `Array.isArray` does not narrow a readonly array, hence the guard.
function isList(
  result: FieldMessageInput | readonly FieldMessageInput[],
): result is readonly FieldMessageInput[] {
  return Array.isArray(result);
}

function asList(result: ValidationResult): readonly FieldMessageInput[] {
  if (result === null || result === undefined) {
    return [];
  }
  return isList(result) ? result : [result];
}

function textOf(message: FieldMessageInput): string {
  return typeof message === "string" ? message : message.text;
}

/**
 * Runs `rule`, a check of one value, on each present end of a range: a
 * number range's `min` and `max` bound both ends. A message both ends
 * earn is given once. Open ends and `null` pass.
 */
export function endsRule<T, F extends object>(
  rule: Validator<T>,
): Validator<Range<T, F>> {
  return (range, context) => {
    if (range === null) {
      return null;
    }
    const messages: FieldMessageInput[] = [];
    for (const end of [range.start, range.end]) {
      if (end === null) {
        continue;
      }
      for (const message of asList(rule(end, context))) {
        if (!messages.some((held) => textOf(held) === textOf(message))) {
          messages.push(message);
        }
      }
    }
    return messages;
  };
}

/**
 * `endsRule` on the ends a range shows rather than the ends it stores: a
 * half-open date range is checked on its last day, not the day after it,
 * so a `max` of 31 March lets a range end on the 31st.
 */
export function shownEndsRule<T, F extends object, S, C, R>(
  kind: RangeKind<T, F, S, C, R>,
  rule: Validator<T>,
  bounds: RangeBounds,
  context: () => C,
): Validator<Range<T, F>> {
  const ends = endsRule<T, F>(rule);
  return (range, validator) =>
    ends(
      range === null
        ? null
        : { ...range, end: shownEnd(kind, range, bounds, context()) },
      validator,
    );
}

/**
 * Runs `rule`, a check of fixed ends, on what a range value stands for
 * now: the ends themselves, or its rule resolved by the kind with
 * `context()`. So the span and end rules hold for a range kept as a rule
 * too.
 */
export function resolvedRule<T, F extends object, S, C, R>(
  kind: RangeKind<T, F, S, C, R>,
  rule: Validator<Range<T, F>>,
  context: () => C,
): Validator<RangeValue<T, F, R>> {
  return (value, validator) =>
    rule(
      value === null ? null : resolveRange(kind, value, context()),
      validator,
    );
}
