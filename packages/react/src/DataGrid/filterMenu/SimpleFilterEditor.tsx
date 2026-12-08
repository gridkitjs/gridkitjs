import {
  Fragment,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useState,
  type RefCallback,
} from "react";
import type {
  FilterOperator,
  GridMessages,
  OperatorFilterEntry,
} from "@gridkitjs/core";
import {
  conditionsFromRows,
  filterOperandArity,
  parseFilterOperand,
  type ConditionRowDraft,
  draftToFilter,
  filterDraftChanged,
  filterEditorReducer,
} from "@gridkitjs/core/renderer";
import { FormsScope } from "@gridkitjs/forms/renderer";
import ConditionRow, { type OperandEnd } from "./ConditionRow";
import type { FilterEditorProps } from "./filterEditor";
import type { OperandHandle } from "./operandBoxParts";
import {
  initialSimpleEditorState,
  openConditions,
  sameConditionRows,
  simpleEditorReducer,
  type Combinator,
} from "./simpleEditorState";

const COMBINATORS: readonly Combinator[] = ["and", "or"];

/** The boxes a row shows, by end, in the order focus reaches them. */
function endsOf(row: ConditionRowDraft): readonly OperandEnd[] {
  switch (filterOperandArity(row.operator)) {
    case 0:
      return [];
    case 1:
      return ["from"];
    case 2:
      return ["from", "to"];
  }
}

/** The text a row's box at `end` holds. */
function textAt(row: ConditionRowDraft, end: OperandEnd): string {
  return end === "from" ? row.text : row.textTo;
}

/**
 * The handles of the editor's value boxes, by row and end, with a `ref` for
 * each that keeps its identity across renders.
 */
function createBoxRegistry() {
  const handles = new Map<string, OperandHandle>();
  const refs = new Map<string, RefCallback<OperandHandle>>();
  const keyOf = (index: number, end: OperandEnd) => `${String(index)}:${end}`;
  return {
    get: (index: number, end: OperandEnd) => handles.get(keyOf(index, end)),
    ref: (index: number, end: OperandEnd): RefCallback<OperandHandle> => {
      const key = keyOf(index, end);
      let ref = refs.get(key);
      if (ref === undefined) {
        ref = (handle) => {
          if (handle === null) {
            handles.delete(key);
          } else {
            handles.set(key, handle);
          }
        };
        refs.set(key, ref);
      }
      return ref;
    },
  };
}

interface CombinatorChoiceProps {
  /** The radio buttons' shared `name`, unique to the editor. */
  readonly name: string;
  readonly combinator: Combinator;
  readonly messages: GridMessages;
  readonly onChange: (combinator: Combinator) => void;
}

/** And or Or, between the two conditions: native radio buttons, one tab stop. */
function CombinatorChoice({
  name,
  combinator,
  messages,
  onChange,
}: CombinatorChoiceProps) {
  return (
    <div
      role="radiogroup"
      aria-label={messages.filterCombinatorLabel}
      className="gridkit-filter-menu-combinator"
    >
      {COMBINATORS.map((choice) => (
        <label key={choice} className="gridkit-filter-menu-combinator-option">
          <input
            type="radio"
            name={name}
            checked={choice === combinator}
            onChange={() => {
              onChange(choice);
            }}
          />
          {choice === "and" ? messages.filterAnd : messages.filterOr}
        </label>
      ))}
    </div>
  );
}

export interface SimpleFilterEditorProps<Row> extends FilterEditorProps<Row> {
  /**
   * The operator its first condition starts at, chosen from the excel
   * editor's operator submenu — which shows this editor in place of its
   * checklist. A checklist's values are that editor's to show, so they are
   * not called a custom filter here then.
   */
  readonly operator?: FilterOperator | undefined;
}

/**
 * A filter menu's simple editor: one condition — an operator and its value —
 * and an optional second, joined to it by and/or. It opens on the column's
 * conditions, read by `@gridkitjs/core`'s `describeColumnFilter` and
 * `conditionRowsFrom`, its first at `operator` when given one. On a filter
 * it cannot show — a checklist's values, or a custom filter — it says so
 * above empty conditions, which replace it once applied.
 *
 * The conditions are text until applied, when `conditionsFromRows` reads
 * them as the column's type filters. A condition missing a value, or holding
 * one that doesn't read, keeps the menu open: its boxes are marked invalid,
 * described by a message, and the first takes focus — unless they are as it
 * opened them, as the empty ones on a column it shows no filter for: OK then
 * closes the menu as Cancel would, rather than asking for a value.
 *
 * Set in code while it is open, the column's filter shows in place of what
 * was typed, as it would on reopening the menu.
 */
export default function SimpleFilterEditor<Row>({
  column,
  menu,
  controller,
  messages,
  locale,
  initialFocusRef,
  applyFilter,
  operator,
  ref,
}: SimpleFilterEditorProps<Row>) {
  const type = column.column.type;
  const filter = controller.getState().filter;
  const open = (over: typeof filter) =>
    openConditions(over, column.id, menu.operators, type, operator);
  const [{ opened, draft, invalid }, dispatch] = useReducer(
    simpleEditorReducer<Row>,
    filter,
    (over) => initialSimpleEditorState(open(over)),
  );
  // Set in code while the menu is open — `setFilter`, a controlled `filter`.
  if (filter !== opened.over) {
    dispatch({ type: "filterChanged", opened: open(filter) });
  }
  const [boxes] = useState(createBoxRegistry);
  const invalidMessageId = useId();
  const combinatorName = useId();

  /**
   * Puts `conditions` in place of every entry about the column — unless
   * they are the column's own, so a filter set in code stays as written.
   */
  function applyConditions(
    conditions: readonly OperatorFilterEntry<Row>[],
  ): void {
    const applied = filterEditorReducer(opened.filterDraft, {
      type: "setConditions",
      conditions,
      combinator: draft.combinator,
    });
    if (filterDraftChanged(opened.filterDraft, applied)) {
      applyFilter(
        draftToFilter(applied, column.id, controller.getState().filter),
      );
    }
  }

  useImperativeHandle(ref, () => ({
    apply: () => {
      // Text a box can't read ("1e", a date missing its year) leaves the
      // draft as it was, so the box says so itself, with its own message.
      const unreadable = draft.rows.flatMap((row, index) =>
        endsOf(row).flatMap((end) => {
          const box = boxes.get(index, end);
          return box !== undefined && box.getError() !== null ? [box] : [];
        }),
      );
      const [firstUnreadable] = unreadable;
      if (firstUnreadable !== undefined) {
        for (const box of unreadable) {
          box.revealMessages();
        }
        firstUnreadable.focus();
        return false;
      }
      const parsed = conditionsFromRows<Row>(draft.rows, column.id, type);
      if (parsed.invalid.length === 0) {
        applyConditions(parsed.conditions);
        return true;
      }
      // Nothing typed since it opened: OK closes it, as Cancel would, rather
      // than asking for a value.
      if (sameConditionRows(draft, opened.draft)) {
        return true;
      }
      dispatch({ type: "markInvalid", rows: parsed.invalid });
      return false;
    },
  }));

  // After the render marking it, so the box is invalid as it takes focus.
  useLayoutEffect(() => {
    for (const index of invalid) {
      const row = draft.rows[index];
      const end =
        row === undefined
          ? undefined
          : endsOf(row).find(
              (at) => parseFilterOperand(textAt(row, at), type) === undefined,
            );
      if (end !== undefined) {
        boxes.get(index, end)?.focus();
        return;
      }
    }
  }, [invalid, draft.rows, type, boxes]);

  return (
    // A box shows its message once OK finds it, not as focus leaves it: a
    // message appearing on blur moves OK from under the pointer pressing it.
    <FormsScope locale={locale} showMessages="submit">
      <div className="gridkit-filter-menu-conditions">
        {opened.custom && (
          <p className="gridkit-filter-menu-custom">{messages.customFilter}</p>
        )}
        {draft.rows.map((row, index) => (
          // A row is its place: the first condition, or the second.
          <Fragment key={index}>
            {index > 0 && (
              <CombinatorChoice
                name={combinatorName}
                combinator={draft.combinator}
                messages={messages}
                onChange={(combinator) => {
                  dispatch({ type: "setCombinator", combinator });
                }}
              />
            )}
            <ConditionRow
              row={row}
              position={index + 1}
              menu={menu}
              column={column.column}
              messages={messages}
              invalidMessageId={
                invalid.includes(index) ? invalidMessageId : undefined
              }
              focusRef={index === 0 ? initialFocusRef : undefined}
              boxRef={(end) => boxes.ref(index, end)}
              onChange={(next) => {
                dispatch({ type: "editRow", index, row: next });
              }}
            />
          </Fragment>
        ))}
        {invalid.length > 0 && (
          <p id={invalidMessageId} className="gridkit-filter-menu-invalid">
            {messages.filterValueInvalid(menu.family)}
          </p>
        )}
      </div>
    </FormsScope>
  );
}
