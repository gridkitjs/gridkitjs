import {
  Autocomplete,
  ChoiceGroup,
  Field,
  FileInput,
  Form,
  FormLayout,
  ListBox,
  MessageSummary,
  Select,
  TagInput,
  ToggleGroup,
  TransferList,
  TreeSelect,
  type ChoiceOption,
  type FileItem,
  type ToggleOption,
  type TreeOption,
} from "@gridkitjs/forms";
import { useEventReporter, type ReportedEvent } from "./eventLog";
import { usePlaygroundSettings } from "./settings";

const COMPONENT = "Choice inputs";

const BUTTON_CLASS =
  "rounded border border-gridkit-line px-3 py-1 text-sm hover:border-gridkit-hover-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-accent";

const COUNTRIES: readonly ChoiceOption<string>[] = [
  { value: "at", label: "Austria", group: "Europe" },
  { value: "fr", label: "France", group: "Europe" },
  { value: "de", label: "Germany", group: "Europe" },
  { value: "ca", label: "Canada", group: "Americas" },
  { value: "br", label: "Brazil", group: "Americas" },
  { value: "jp", label: "Japan", group: "Asia" },
];

const CITIES: readonly ChoiceOption<string>[] = [
  "Amsterdam",
  "Berlin",
  "Lisbon",
  "Paris",
  "Prague",
  "Vienna",
].map((label) => ({ value: label.toLowerCase(), label }));

const TEAMS: readonly TreeOption<string>[] = [
  {
    value: "sales",
    label: "Sales",
    children: [
      { value: "emea", label: "EMEA sales" },
      { value: "amer", label: "Americas sales" },
    ],
  },
  {
    value: "ops",
    label: "Operations",
    children: [
      { value: "it", label: "IT" },
      { value: "facilities", label: "Facilities" },
    ],
  },
  { value: "finance", label: "Finance" },
];

const PRIORITIES: readonly ChoiceOption<string>[] = [
  { value: "low", label: "Low", description: "Within the quarter" },
  { value: "normal", label: "Normal", description: "Within the month" },
  { value: "high", label: "High", description: "This week" },
];

const REVIEWERS: readonly ChoiceOption<string>[] = [
  "Ana Lima",
  "Ben Okafor",
  "Chen Wei",
  "Dana Kovač",
  "Emil Larsen",
  "Fatima Haddad",
  "Grace Ito",
].map((label) => ({ value: label.toLowerCase().replace(" ", "-"), label }));

const PERMISSIONS: readonly ChoiceOption<string>[] = [
  { value: "orders.read", label: "View orders", group: "Orders" },
  { value: "orders.write", label: "Edit orders", group: "Orders" },
  { value: "users.read", label: "View users", group: "Users" },
  { value: "users.invite", label: "Invite users", group: "Users" },
  { value: "reports.read", label: "View reports", group: "Reports" },
];

const VISIBILITY: readonly ToggleOption<string>[] = [
  { value: "private", label: "Private" },
  { value: "team", label: "Team" },
  { value: "company", label: "Company" },
];

function itemName(item: FileItem): string {
  return item.kind === "file" ? item.file.name : item.name;
}

/** A submit's form data as an object, for the log, a file by its name. */
function formValues(form: HTMLFormElement): Record<string, string[]> {
  const values: Record<string, string[]> = {};
  for (const [name, value] of new FormData(form).entries()) {
    (values[name] ??= []).push(typeof value === "string" ? value : value.name);
  }
  return values;
}

/**
 * Every choice input in one `Form` laid out with `FormLayout`, so they can
 * be compared side by side under the page's preset, colour scheme,
 * direction, density, mode, `readOnly` and `disabled`. Each input's events
 * go to the log named with its label, and a submit the form lets through
 * logs its form data.
 */
export function ChoiceInputsView() {
  const { settings } = usePlaygroundSettings();
  const reporter = useEventReporter(COMPONENT);
  /** The handlers an input reports, each named with its label. */
  const logged = (label: string) => ({
    onFocus: reporter(`onFocus: ${label}`),
    onChange: reporter(`onChange: ${label}`),
    onCommit: reporter(`onCommit: ${label}`),
    onBlur: reporter(`onBlur: ${label}`),
  });
  const logFiles = (name: string) => (event: ReportedEvent) => {
    reporter(`${name}: Attachments`)({
      ...event,
      value: Array.isArray(event.value)
        ? (event.value as readonly FileItem[]).map(itemName)
        : event.value,
      previousValue: undefined,
    });
  };

  return (
    <Form
      aria-label="Project request"
      className="max-w-4xl"
      mode={settings.mode}
      necessityIndicator={settings.necessityIndicator}
      readOnly={settings.readOnly}
      disabled={settings.disabled}
      onSubmit={(event) => {
        event.preventDefault();
        reporter("onSubmit")({
          value: formValues(event.currentTarget),
          nativeEvent: event.nativeEvent,
        });
      }}
    >
      <MessageSummary />
      <FormLayout columns={2}>
        <Field label="Country" required>
          <Select
            name="country"
            options={COUNTRIES}
            searchable
            clearable
            {...logged("Country")}
          />
        </Field>
        <Field label="City" description="Any city, or one suggested">
          <Autocomplete
            name="city"
            options={CITIES}
            clearable
            {...logged("City")}
          />
        </Field>
        <Field label="Team" required>
          <TreeSelect
            name="team"
            options={TEAMS}
            searchable
            {...logged("Team")}
          />
        </Field>
        <Field label="Tags" description="Enter or a comma ends a tag">
          <TagInput name="tags" defaultValue={["launch"]} {...logged("Tags")} />
        </Field>
        <Field label="Priority" required>
          <ChoiceGroup
            name="priority"
            options={PRIORITIES}
            defaultValue="normal"
            {...logged("Priority")}
          />
        </Field>
        <Field label="Visible to">
          <ToggleGroup
            name="visibility"
            options={VISIBILITY}
            appearance="segmented"
            required
            defaultValue="team"
            {...logged("Visible to")}
          />
        </Field>
        <Field label="Reviewers" description="One or more">
          <ListBox
            multiple
            name="reviewers"
            options={REVIEWERS}
            height="10rem"
            {...logged("Reviewers")}
          />
        </Field>
        <Field label="Attachments" description="PDFs and images">
          <FileInput
            name="attachments"
            multiple
            accept=".pdf, image/*"
            maxSize={5_000_000}
            onFocus={logFiles("onFocus")}
            onChange={logFiles("onChange")}
            onCommit={logFiles("onCommit")}
            onBlur={logFiles("onBlur")}
          />
        </Field>
        <Field label="Permissions" span="full">
          <TransferList
            name="permissions"
            options={PERMISSIONS}
            defaultValue={["orders.read"]}
            searchable
            availableLabel="Available permissions"
            chosenLabel="Granted permissions"
            height="10rem"
            {...logged("Permissions")}
          />
        </Field>
      </FormLayout>
      <div className="mt-5 flex gap-3">
        <button type="submit" className={BUTTON_CLASS}>
          Send request
        </button>
        <button type="reset" className={BUTTON_CLASS}>
          Reset
        </button>
      </div>
    </Form>
  );
}
