// Type-checked by the playground's `tsc -b`, never rendered: every input
// takes a binding's `BoundInputProps<V>` with its own value type, so a form
// library adapter's props spread onto any of them. An error here means an
// input lacks a bound prop.
import {
  AmountInput,
  Autocomplete,
  Calendar,
  Checkbox,
  ChoiceGroup,
  DateInput,
  DateRangeInput,
  DateTimeInput,
  DateTimeRangeInput,
  DurationInput,
  FileInput,
  ListBox,
  MaskedInput,
  NumberInput,
  NumberRangeInput,
  PercentInput,
  PeriodInput,
  QuantityInput,
  RangeCalendar,
  SearchInput,
  Select,
  Switch,
  TagInput,
  TextInput,
  TimeInput,
  TimeRangeInput,
  ToggleGroup,
  TransferList,
  TreeSelect,
  type Amount,
  type BoundInputProps,
  type DateRange,
  type DateRangeValue,
  type DateTimeRangeValue,
  type DecimalString,
  type FileItem,
  type NumberRange,
  type Period,
  type PlainDate,
  type PlainDateTime,
  type PlainTime,
  type Quantity,
  type TimeRange,
} from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";

declare function bound<V>(): BoundInputProps<V>;

const options = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
];
const records = [{ value: 1, label: "C001" }];

export function TextInputs() {
  return (
    <>
      <TextInput label="Text" {...bound<string>()} />
      <SearchInput label="Search" {...bound<string>()} />
      <MaskedInput label="Mask" mask="000-000" {...bound<string>()} />
    </>
  );
}

export function NumberInputs() {
  return (
    <>
      <NumberInput label="Number" {...bound<number>()} />
      <NumberInput
        label="Decimal"
        valueType="decimal"
        {...bound<DecimalString>()}
      />
      <PercentInput label="Percent" {...bound<number>()} />
      <AmountInput label="Amount" {...bound<Amount>()} />
      <QuantityInput label="Quantity" units={[]} {...bound<Quantity>()} />
      <NumberRangeInput label="Range" {...bound<NumberRange>()} />
    </>
  );
}

export function DateInputs() {
  return (
    <>
      <DateInput label="Date" {...bound<PlainDate>()} />
      <TimeInput label="Time" {...bound<PlainTime>()} />
      <DateTimeInput label="Date and time" {...bound<PlainDateTime>()} />
      <DateRangeInput label="Dates" {...bound<DateRangeValue>()} />
      <TimeRangeInput label="Times" {...bound<TimeRange>()} />
      <DateTimeRangeInput label="Moments" {...bound<DateTimeRangeValue>()} />
      <PeriodInput label="Period" {...bound<Period<"month">>()} />
      <DurationInput label="Duration" {...bound<number>()} />
      <Calendar aria-label="Day" {...bound<PlainDate>()} />
      <RangeCalendar aria-label="Days" {...bound<DateRange>()} />
    </>
  );
}

export function ChoiceInputs() {
  return (
    <>
      <Select label="One" options={options} {...bound<string>()} />
      <Select
        label="Several"
        multiple
        options={options}
        {...bound<string[]>()}
      />
      <Autocomplete label="Suggested" options={options} {...bound<string>()} />
      <TagInput label="Tags" {...bound<string[]>()} />
      <ChoiceGroup label="Radios" options={options} {...bound<string>()} />
      <ListBox label="List" options={options} {...bound<string>()} />
      <ToggleGroup label="Toggles" options={options} {...bound<string>()} />
      <TransferList label="Moved" options={options} {...bound<string[]>()} />
      <TreeSelect label="Tree" options={options} {...bound<string>()} />
      <FileInput label="Files" {...bound<FileItem[]>()} />
    </>
  );
}

export function ToggleAndLookupInputs() {
  return (
    <>
      <Checkbox label="Checked" {...bound<boolean>()} />
      <Switch label="On" {...bound<boolean>()} />
      <Lookup label="Customer" options={records} {...bound<number>()} />
      <Lookup<number>
        label="Customers"
        multiple
        options={records}
        {...bound<number[]>()}
      />
    </>
  );
}
