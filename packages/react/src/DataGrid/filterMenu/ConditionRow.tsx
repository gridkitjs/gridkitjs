import type { RefCallback } from "react";
import type { ColumnDefinition, GridMessages } from "@gridkitjs/core";
import {
  filterOperandArity,
  parseFilterOperand,
  type ConditionRowDraft,
  type ResolvedColumnFilterMenu,
} from "@gridkitjs/core/renderer";
import { Select } from "@gridkitjs/forms";
import OperandBox, { operandKind } from "./OperandBox";
import type { OperandHandle } from "./operandBoxParts";

/** A condition's value box: its only one, or a `between`'s lower or upper end. */
export type OperandEnd = "from" | "to";

interface ConditionRowProps {
  readonly row: ConditionRowDraft;
  /** Its place among the editor's conditions, from one — what names it. */
  readonly position: number;
  readonly menu: ResolvedColumnFilterMenu;
  /** The column filtered: its `type`, `format` and `options` pick the boxes. */
  readonly column: Pick<
    ColumnDefinition<unknown, unknown>,
    "type" | "format" | "options"
  >;
  readonly messages: GridMessages;
  /**
   * The id of the message saying its value is missing, while it is marked
   * so: each box left empty is then invalid, and described by it.
   */
  readonly invalidMessageId: string | undefined;
  /**
   * The `ref` of the control focus starts on: its first box, or its operator
   * select when its operator takes no operand.
   */
  readonly focusRef: RefCallback<HTMLElement> | undefined;
  /** The `ref` each of its boxes hands its handle to, by end. */
  readonly boxRef: (end: OperandEnd) => RefCallback<OperandHandle>;
  readonly onChange: (row: ConditionRowDraft) => void;
}

/**
 * One condition of a filter menu's editor, as typed: an operator select,
 * then a box for each operand its operator takes — none for the blanks
 * operators, two for `between`'s ends — each the forms input for the
 * column (`operandKind`), reading and showing values in the locale.
 */
export default function ConditionRow({
  row,
  position,
  menu,
  column,
  messages,
  invalidMessageId,
  focusRef,
  boxRef,
  onChange,
}: ConditionRowProps) {
  const arity = filterOperandArity(row.operator);
  // A condition set in code can use an operator the column doesn't offer; it
  // is listed too, so the row shows the condition as it is.
  const operators = menu.operators.includes(row.operator)
    ? menu.operators
    : [row.operator, ...menu.operators];
  const kind = operandKind(column, row.operator, messages);

  /**
   * How the box holding `text` is marked while the row is: missing its
   * value when empty — a `between`'s missing end, not the one filled in.
   */
  function markOf(text: string) {
    const invalid =
      invalidMessageId !== undefined &&
      parseFilterOperand(text, column.type) === undefined;
    return { invalid, describedBy: invalid ? invalidMessageId : undefined };
  }

  return (
    <div
      role="group"
      aria-label={messages.filterConditionLabel(position)}
      className="gridkit-filter-menu-condition"
    >
      <Select
        ref={arity === 0 ? focusRef : undefined}
        className="gridkit-filter-menu-operator"
        aria-label={messages.filterOperatorFieldLabel}
        options={operators.map((operator) => ({
          value: operator,
          label: messages.filterOperatorLabel(operator, menu.family),
        }))}
        value={row.operator}
        onChange={(event) => {
          // A condition always has an operator: emptying the select is
          // ignored, and it goes back to the one the row holds.
          if (event.value !== null) {
            onChange({ ...row, operator: event.value });
          }
        }}
      />
      {arity > 0 && (
        <OperandBox
          kind={kind}
          type={column.type}
          text={row.text}
          label={
            arity === 2 ? messages.filterFromLabel : messages.filterValueLabel
          }
          {...markOf(row.text)}
          focusRef={focusRef}
          handleRef={boxRef("from")}
          onChange={(text) => {
            onChange({ ...row, text });
          }}
        />
      )}
      {arity === 2 && (
        <OperandBox
          kind={kind}
          type={column.type}
          text={row.textTo}
          label={messages.filterToLabel}
          {...markOf(row.textTo)}
          focusRef={undefined}
          handleRef={boxRef("to")}
          onChange={(textTo) => {
            onChange({ ...row, textTo });
          }}
        />
      )}
    </div>
  );
}
