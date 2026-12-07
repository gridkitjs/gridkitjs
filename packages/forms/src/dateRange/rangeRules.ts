import {
  maxSpanRule,
  minSpanRule,
  requiredRule,
  resolvedRule,
  shownEndsRule,
  type Range,
  type RangeBounds,
  type RangeKind,
  type RangeValue,
  type SpanFormatter,
  type Validator,
} from "@gridkitjs/forms-core";

/** What a range input's built-in checks are made from. */
export interface RangeRulesOptions<T, F extends object, C, R> {
  readonly kind: RangeKind<T, F, number, C, R>;
  readonly context: C;
  readonly bounds: RangeBounds;
  readonly required: boolean;
  /** Checks of one value, run on each end as shown: `min`, `max`, a disabled day. */
  readonly endRules: readonly Validator<T>[];
  /** The span limits, in the kind's span unit. */
  readonly minSpan: number | undefined;
  readonly maxSpan: number | undefined;
  readonly formatSpan: SpanFormatter<number>;
}

/**
 * A range input's built-in checks, in order: a value when required, each
 * end's limits on the ends shown, then the span limits; all on the ends a
 * rule stands for when the value is one.
 */
export function rangeRules<T, F extends object, C, R>({
  kind,
  context,
  bounds,
  required,
  endRules,
  minSpan,
  maxSpan,
  formatSpan,
}: RangeRulesOptions<T, F, C, R>): Validator<RangeValue<T, F, R>>[] {
  const contextNow = () => context;
  const fixed: Validator<Range<T, F>>[] = [
    ...endRules.map((rule) => shownEndsRule(kind, rule, bounds, contextNow)),
    ...(minSpan === undefined
      ? []
      : [minSpanRule(kind, minSpan, contextNow, formatSpan)]),
    ...(maxSpan === undefined
      ? []
      : [maxSpanRule(kind, maxSpan, contextNow, formatSpan)]),
  ];
  return [
    ...(required ? [requiredRule<RangeValue<T, F, R>>()] : []),
    ...fixed.map((rule) => resolvedRule(kind, rule, contextNow)),
  ];
}
