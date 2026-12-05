import { compareDates, type PlainDate } from "./values";

/**
 * Where picking a range of days in a calendar stands: nothing picked yet;
 * a first day chosen (the anchor), waiting for the other end while
 * `target`, the day under the pointer or focus, previews it; or a mouse or
 * pen pressed on a day and dragged to `target`. `fromAnchor` marks a press
 * made while an anchor was already set, which picks the other end even
 * when it lets go on the anchor itself.
 */
export type RangePick =
  | { readonly kind: "idle" }
  | {
      readonly kind: "anchored";
      readonly anchor: PlainDate;
      readonly target: PlainDate;
    }
  | {
      readonly kind: "dragging";
      readonly anchor: PlainDate;
      readonly target: PlainDate;
      readonly fromAnchor: boolean;
    };

/** The days a range covers, both ends included and in order. */
export interface PickedDays {
  readonly first: PlainDate;
  readonly last: PlainDate;
}

/** What can happen while a range is picked. */
export type RangePickAction =
  /** A day clicked, tapped, or chosen with Enter or Space. */
  | { readonly type: "choose"; readonly date: PlainDate }
  /** The pointer moved over a day, or focus moved to one. */
  | { readonly type: "preview"; readonly date: PlainDate }
  /** A mouse or pen pressed on a day. */
  | { readonly type: "press"; readonly date: PlainDate }
  /** That press let go. */
  | { readonly type: "release" }
  /** That press lost its pointer: cancelled, or its capture taken. */
  | { readonly type: "lose" }
  /** Escape: a range in progress is dropped. */
  | { readonly type: "cancel" };

/** The picking state after an action, and the days it picked, if it finished a range. */
export interface RangePickStep {
  readonly state: RangePick;
  readonly picked: PickedDays | null;
}

const IDLE: RangePick = { kind: "idle" };

/** `a` and `b` as a range's first and last days, whichever comes first. */
export function pickedDays(a: PlainDate, b: PlainDate): PickedDays {
  return compareDates(a, b) <= 0
    ? { first: a, last: b }
    : { first: b, last: a };
}

/** The days a range in progress would cover now: anchor to target. `null` while nothing is anchored. */
export function rangePickPreview(state: RangePick): PickedDays | null {
  return state.kind === "idle" ? null : pickedDays(state.anchor, state.target);
}

/**
 * Picking a range of days after `action`. A choice sets the anchor, then
 * the other end, which finishes the range; a press and a release on
 * another day finish it in one gesture, while a release where the press
 * began leaves that day anchored, as a click would. A day `selectable`
 * refuses cannot be an end: choosing one does nothing, and a drag let go
 * over one keeps its anchor. Escape drops the range in progress.
 */
export function rangePickReducer(
  state: RangePick,
  action: RangePickAction,
  selectable: (date: PlainDate) => boolean,
): RangePickStep {
  const stay: RangePickStep = { state, picked: null };
  switch (action.type) {
    case "choose": {
      if (state.kind === "dragging" || !selectable(action.date)) {
        return stay;
      }
      if (state.kind === "idle") {
        return {
          state: { kind: "anchored", anchor: action.date, target: action.date },
          picked: null,
        };
      }
      return { state: IDLE, picked: pickedDays(state.anchor, action.date) };
    }
    case "preview":
      return state.kind === "idle" || state.target === action.date
        ? stay
        : { state: { ...state, target: action.date }, picked: null };
    case "press":
      if (state.kind === "anchored") {
        return {
          state: {
            kind: "dragging",
            anchor: state.anchor,
            target: action.date,
            fromAnchor: true,
          },
          picked: null,
        };
      }
      return state.kind === "idle" && selectable(action.date)
        ? {
            state: {
              kind: "dragging",
              anchor: action.date,
              target: action.date,
              fromAnchor: false,
            },
            picked: null,
          }
        : stay;
    case "release": {
      if (state.kind !== "dragging") {
        return stay;
      }
      const { anchor, target, fromAnchor } = state;
      const anchored: RangePick = { kind: "anchored", anchor, target };
      if (!selectable(target) || (!fromAnchor && target === anchor)) {
        return { state: anchored, picked: null };
      }
      return { state: IDLE, picked: pickedDays(anchor, target) };
    }
    case "lose":
      if (state.kind !== "dragging") {
        return stay;
      }
      return {
        state: state.fromAnchor
          ? { kind: "anchored", anchor: state.anchor, target: state.anchor }
          : IDLE,
        picked: null,
      };
    case "cancel":
      return state.kind === "idle" ? stay : { state: IDLE, picked: null };
  }
}
