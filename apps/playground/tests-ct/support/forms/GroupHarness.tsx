import { useState, type MouseEvent } from "react";
import {
  ChoiceGroup,
  Field,
  ListBox,
  ToggleGroup,
  type ChoiceGroupAppearance,
  type ChoiceOption,
  type Density,
  type DisabledOptions,
  type FieldMessageInput,
  type FieldMode,
  type ToggleGroupAppearance,
  type ToggleOption,
} from "@gridkitjs/forms";
import { EventList, useEventRecorder, type AnyFieldEvent } from "./EventLog";

export interface GroupHarnessProps {
  readonly component: "choice-group" | "list-box" | "toggle-group";
  /**
   * The options: five fruits, Cherry disabled (`"fruits"`); the same with
   * descriptions (`"described"`); or `many` numbered options in five
   * groups (`"many"`).
   */
  readonly options?: "fruits" | "described" | "many";
  readonly many?: number;
  readonly multiple?: boolean;
  /** A choice group's `appearance`, or a toggle group's. */
  readonly appearance?: ChoiceGroupAppearance | ToggleGroupAppearance;
  readonly orientation?: "horizontal" | "vertical";
  /** The first fruit drawn as an icon alone, in a toggle group. */
  readonly iconOnly?: boolean;
  /** The label of the `Field` around it. */
  readonly fieldLabel?: string;
  readonly defaultValue?: string | readonly string[] | null;
  readonly name?: string;
  readonly required?: boolean;
  readonly message?: FieldMessageInput;
  readonly mode?: FieldMode;
  readonly readOnly?: boolean;
  readonly disabled?: boolean;
  readonly density?: Density;
  readonly dir?: "ltr" | "rtl";
  readonly disabledOptions?: DisabledOptions;
  readonly searchable?: boolean;
  readonly selectAll?: boolean;
  readonly maxCount?: number;
  readonly selectionFollowsFocus?: boolean;
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

const FRUIT_NAMES = ["Apple", "Banana", "Cherry", "Date", "Elderberry"];

function fruitOptions(described: boolean): ToggleOption<string>[] {
  return FRUIT_NAMES.map((label) => ({
    value: label.toLowerCase(),
    label,
    disabled: label === "Cherry",
    ...(described ? { description: `${label} from the orchard` } : {}),
  }));
}

function manyOptions(count: number): ChoiceOption<string>[] {
  return Array.from({ length: count }, (_, index) => ({
    value: `o${String(index + 1)}`,
    label: `Option ${String(index + 1)}`,
    group: `Group ${String(Math.floor((index * 5) / count) + 1)}`,
  }));
}

const ICON = (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="6" />
  </svg>
);

/**
 * A `ChoiceGroup`, `ListBox` or `ToggleGroup` in a `Field`, inside a
 * `<form>` with an input before and after it and "Submit" and "Reset"
 * buttons. Every handler call is logged in order in the "Events" list,
 * which "Clear events" empties without taking focus; a submit writes the
 * form's `FormData` to "submitted", and the last value `onChange` gave
 * shows in "value".
 */
export default function GroupHarness({
  component,
  options = "fruits",
  many = 50,
  multiple = false,
  appearance,
  iconOnly = false,
  fieldLabel = "Fruit",
  defaultValue,
  required,
  message,
  mode,
  readOnly,
  disabled,
  density,
  dir,
  searchable,
  selectAll,
  maxCount,
  selectionFollowsFocus,
  orientation,
  ...props
}: GroupHarnessProps) {
  const { events, record, clear } = useEventRecorder();
  const [submitted, setSubmitted] = useState("none");
  const [value, setValue] = useState<unknown>("none");
  const listed: ToggleOption<string>[] =
    options === "many"
      ? manyOptions(many)
      : fruitOptions(options === "described");
  if (iconOnly && listed[0] !== undefined) {
    listed[0] = { ...listed[0], icon: ICON, iconOnly: true };
  }
  const handlers = {
    onFocus: record("onFocus"),
    onBeforeChange: record("onBeforeChange"),
    onChange: (event: AnyFieldEvent) => {
      record("onChange")(event);
      setValue(event.value);
    },
    onValidate: record("onValidate"),
    onBeforeCommit: record("onBeforeCommit"),
    onCommit: record("onCommit"),
    onBlur: record("onBlur"),
  };
  const single = {
    ...props,
    ...handlers,
    defaultValue: typeof defaultValue === "string" ? defaultValue : null,
  };
  const several = {
    ...props,
    ...handlers,
    multiple: true as const,
    defaultValue: Array.isArray(defaultValue) ? defaultValue : null,
  };

  let input;
  if (component === "choice-group") {
    const look = appearance as ChoiceGroupAppearance | undefined;
    input = multiple ? (
      <ChoiceGroup
        {...several}
        options={listed}
        appearance={look}
        orientation={orientation}
      />
    ) : (
      <ChoiceGroup
        {...single}
        options={listed}
        appearance={look}
        orientation={orientation}
      />
    );
  } else if (component === "toggle-group") {
    const look = appearance as ToggleGroupAppearance | undefined;
    input = multiple ? (
      <ToggleGroup
        {...several}
        options={listed}
        appearance={look}
        orientation={orientation}
      />
    ) : (
      <ToggleGroup
        {...single}
        options={listed}
        appearance={look}
        orientation={orientation}
      />
    );
  } else {
    input = multiple ? (
      <ListBox
        {...several}
        options={listed}
        searchable={searchable}
        selectAll={selectAll}
        maxCount={maxCount}
      />
    ) : (
      <ListBox
        {...single}
        options={listed}
        searchable={searchable}
        selectionFollowsFocus={selectionFollowsFocus}
      />
    );
  }

  return (
    <div dir={dir}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
        }}
      >
        <label>
          Before <input />
        </label>
        <Field
          label={fieldLabel}
          required={required}
          message={message}
          mode={mode}
          readOnly={readOnly}
          disabled={disabled}
          density={density}
        >
          {input}
        </Field>
        <label>
          Next <input />
        </label>
        <button type="submit">Submit</button>
        <button type="reset">Reset</button>
      </form>
      <p data-testid="submitted">{submitted}</p>
      <p data-testid="value">{JSON.stringify(value)}</p>
      <button type="button" onMouseDown={keepFocus} onClick={clear}>
        Clear events
      </button>
      <EventList events={events} />
    </div>
  );
}
