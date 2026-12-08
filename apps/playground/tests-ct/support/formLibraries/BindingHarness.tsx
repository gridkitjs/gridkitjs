import {
  Checkbox,
  ChoiceGroup,
  DateInput,
  DateRangeInput,
  FileInput,
  Form,
  FormSection,
  FormsProvider,
  MaskedInput,
  NumberInput,
  Select,
  TextInput,
  ToggleGroup,
  type BoundInputProps,
  type DateRangeValue,
  type FileItem,
  type PlainDate,
  type InputHandle,
  type ShowMessages,
  type UpdateOn,
} from "@gridkitjs/forms";
import { Lookup } from "@gridkitjs/forms-lookup";
import {
  useCallback,
  useRef,
  useState,
  type ReactNode,
  type RefCallback,
} from "react";
import { customerOption, customers } from "../../../src/lookup/records";
import { useFakeField, useFakeForm, type FakeForm } from "./fakeLibrary";

/** The inputs the harness binds, one of each kind. */
export type BoundKind =
  | "text"
  | "number"
  | "mask"
  | "date"
  | "dateRange"
  | "select"
  | "multipleSelect"
  | "choiceGroup"
  | "toggleGroup"
  | "checkbox"
  | "file"
  | "lookup";

export interface BindingHarnessProps {
  readonly kind: BoundKind;
  readonly updateOn?: UpdateOn;
  readonly errorTiming?: "library" | "showMessages";
  /** The forms `showMessages` around the input. */
  readonly showMessages?: ShowMessages;
  /** The input's own `required`. */
  readonly required?: boolean;
  /** The text input's own `disabled`, set before the bound props. */
  readonly disabled?: boolean;
  /** A library rule: "Enter a value" while the value is empty. */
  readonly libraryRequired?: boolean;
  /** The library's starting value. */
  readonly defaultValue?: unknown;
  /** The input sits in a collapsed `FormSection`. */
  readonly collapsed?: boolean;
}

const OPTIONS = [
  { value: "a", label: "Apple" },
  { value: "b", label: "Banana" },
];
const CUSTOMERS = customers.slice(0, 40).map(customerOption);

/** The library rule "Enter a value". */
function requiredRule(value: unknown): unknown {
  return value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
    ? "Enter a value"
    : undefined;
}

interface BoundProps {
  readonly form: FakeForm;
  readonly updateOn: UpdateOn | undefined;
  readonly errorTiming: "library" | "showMessages";
  readonly libraryRequired: boolean;
  readonly required: boolean;
  readonly disabled: boolean;
  readonly handleRef: RefCallback<InputHandle<unknown>>;
  /** Logs one of the app's own handler calls. */
  readonly log: (entry: string) => void;
}

/** The binding of one kind's value type, with the app's handlers logging. */
function useBound<V>({
  form,
  updateOn,
  errorTiming,
  libraryRequired,
  handleRef,
  log,
}: BoundProps): BoundInputProps<V> {
  return useFakeField<V>(form, "field", {
    updateOn,
    errorTiming,
    handleRef,
    rules: libraryRequired ? [requiredRule] : [],
    onChange: (event) => {
      log(`onChange ${event.source}`);
    },
    onCommit: (event) => {
      log(`onCommit ${event.trigger}`);
    },
  });
}

function BoundInput(props: BoundProps & { readonly kind: BoundKind }) {
  switch (props.kind) {
    case "text":
      return <BoundText {...props} />;
    case "number":
      return <BoundNumber {...props} />;
    case "mask":
      return <BoundMask {...props} />;
    case "date":
      return <BoundDate {...props} />;
    case "dateRange":
      return <BoundDateRange {...props} />;
    case "select":
      return <BoundSelect {...props} />;
    case "multipleSelect":
      return <BoundMultipleSelect {...props} />;
    case "choiceGroup":
      return <BoundChoiceGroup {...props} />;
    case "toggleGroup":
      return <BoundToggleGroup {...props} />;
    case "checkbox":
      return <BoundCheckbox {...props} />;
    case "file":
      return <BoundFile {...props} />;
    case "lookup":
      return <BoundLookup {...props} />;
  }
}

function BoundNumber(props: BoundProps) {
  return (
    <NumberInput
      label="Bound"
      min={5}
      required={props.required}
      {...useBound<number>(props)}
    />
  );
}

function BoundText(props: BoundProps) {
  return (
    <TextInput
      label="Bound"
      required={props.required}
      disabled={props.disabled}
      {...useBound<string>(props)}
    />
  );
}

function BoundMask(props: BoundProps) {
  return (
    <MaskedInput
      label="Bound"
      mask="000-000"
      required={props.required}
      {...useBound<string>(props)}
    />
  );
}

function BoundDate(props: BoundProps) {
  return (
    <DateInput
      label="Bound"
      locale="en-US"
      min="2026-01-01"
      required={props.required}
      {...useBound<PlainDate>(props)}
    />
  );
}

function BoundDateRange(props: BoundProps) {
  return (
    <DateRangeInput
      label="Bound"
      locale="en-US"
      min="2026-01-01"
      required={props.required}
      {...useBound<DateRangeValue>(props)}
    />
  );
}

function BoundSelect(props: BoundProps) {
  return (
    <Select
      label="Bound"
      options={OPTIONS}
      required={props.required}
      {...useBound<string>(props)}
    />
  );
}

function BoundMultipleSelect(props: BoundProps) {
  return (
    <Select
      label="Bound"
      multiple
      options={OPTIONS}
      required={props.required}
      {...useBound<string[]>(props)}
    />
  );
}

function BoundChoiceGroup(props: BoundProps) {
  return (
    <ChoiceGroup
      label="Bound"
      options={OPTIONS}
      required={props.required}
      {...useBound<string>(props)}
    />
  );
}

function BoundToggleGroup(props: BoundProps) {
  return (
    <ToggleGroup
      label="Bound"
      options={OPTIONS}
      required={props.required}
      {...useBound<string>(props)}
    />
  );
}

function BoundCheckbox(props: BoundProps) {
  return (
    <Checkbox
      label="Bound"
      required={props.required}
      {...useBound<boolean>(props)}
    />
  );
}

function BoundFile(props: BoundProps) {
  return (
    <FileInput
      label="Bound"
      required={props.required}
      {...useBound<FileItem[]>(props)}
    />
  );
}

function BoundLookup(props: BoundProps) {
  return (
    <Lookup<number>
      label="Bound"
      options={CUSTOMERS}
      required={props.required}
      {...useBound<number>(props)}
    />
  );
}

/** The first control around the input that would refuse a plain form's submit, as `Form` finds it. */
function carrierMessage(root: HTMLElement | null): string {
  const controls = root?.querySelectorAll("input, select, textarea") ?? [];
  for (const control of controls) {
    if (
      (control instanceof HTMLInputElement ||
        control instanceof HTMLSelectElement ||
        control instanceof HTMLTextAreaElement) &&
      control.willValidate &&
      !control.validity.valid
    ) {
      return control.validationMessage;
    }
  }
  return "";
}

function Status({ name, children }: { name: string; children: ReactNode }) {
  return (
    <output role="status" aria-label={name}>
      {children}
    </output>
  );
}

/**
 * One forms input of `kind`, labelled "Bound", bound to the field "field"
 * of a fake form library through `useFieldBinding`, inside a `Form` with
 * `noValidate`. "Submit" runs the library's submit, which writes the
 * values to "Submitted" when no field holds an error. "Reset" resets the
 * library, "Push" sets a value from elsewhere, "Library error" and
 * "Textless error" give the field an error of the library's own, "Read"
 * writes the handle's `getError()` to "Error" and the validity a plain
 * form reads to "Validity", and "Focus" calls the handle's `focus`. The
 * app's `onChange` and `onCommit` calls are counted in "Events".
 */
export default function BindingHarness({
  kind,
  updateOn,
  errorTiming = "library",
  showMessages,
  required = false,
  disabled = false,
  libraryRequired = false,
  defaultValue = null,
  collapsed = false,
}: BindingHarnessProps) {
  const form = useFakeForm({ field: defaultValue });
  const handle = useRef<InputHandle<unknown> | null>(null);
  const setHandle = useCallback((instance: InputHandle<unknown> | null) => {
    handle.current = instance;
  }, []);
  const bound = useRef<HTMLDivElement | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [read, setRead] = useState<{ error: string; validity: string }>({
    error: "",
    validity: "",
  });
  const [submitted, setSubmitted] = useState("");
  const pushed: Record<BoundKind, unknown> = {
    text: "pushed",
    number: 42,
    mask: "123456",
    date: "2026-05-04",
    dateRange: { start: "2026-05-04", end: "2026-05-09" },
    select: "b",
    multipleSelect: ["b"],
    choiceGroup: "b",
    toggleGroup: "b",
    checkbox: true,
    file: [],
    lookup: 3,
  };

  const input = (
    <div ref={bound}>
      <BoundInput
        kind={kind}
        form={form}
        required={required}
        disabled={disabled}
        handleRef={setHandle}
        updateOn={updateOn}
        errorTiming={errorTiming}
        libraryRequired={libraryRequired}
        log={(entry) => {
          setEvents((list) => [...list, entry]);
        }}
      />
    </div>
  );

  const content = (
    <Form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        form.submit((values) => {
          setSubmitted(JSON.stringify(values.field ?? null));
        });
      }}
    >
      {collapsed ? (
        <FormSection title="More" collapsible defaultExpanded={false}>
          {input}
        </FormSection>
      ) : (
        input
      )}
      <button type="submit">Submit</button>
    </Form>
  );

  return (
    <div>
      {showMessages === undefined ? (
        content
      ) : (
        <FormsProvider showMessages={showMessages}>{content}</FormsProvider>
      )}
      <div>
        <button
          type="button"
          onClick={() => {
            form.reset();
          }}
        >
          Reset
        </button>
        <button
          type="button"
          onClick={() => {
            form.pushValue("field", pushed[kind]);
          }}
        >
          Push
        </button>
        <button
          type="button"
          onClick={() => {
            form.setErrors("field", ["Taken by the library"]);
          }}
        >
          Library error
        </button>
        <button
          type="button"
          onClick={() => {
            form.setErrors("field", [true]);
          }}
        >
          Textless error
        </button>
        <button
          type="button"
          onClick={() => {
            setRead({
              error: handle.current?.getError() ?? "null",
              validity: carrierMessage(bound.current) || "null",
            });
          }}
        >
          Read
        </button>
        <button
          type="button"
          onClick={() => {
            handle.current?.focus();
          }}
        >
          Focus
        </button>
      </div>
      <Status name="Value">{JSON.stringify(form.field("field").value)}</Status>
      <Status name="Submitted">{submitted}</Status>
      <Status name="Error">{read.error}</Status>
      <Status name="Validity">{read.validity}</Status>
      <Status name="Events">{events.join(", ")}</Status>
    </div>
  );
}
