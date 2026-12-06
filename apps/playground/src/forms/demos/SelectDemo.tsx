import { useMemo, useState } from "react";
import {
  Select,
  type ChoiceOption,
  type MultipleSelectProps,
  type OptionColumn,
  type OptionSource,
  type SingleSelectProps,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `Select` with `multiple`, reporting its events under `component`. */
function LoggedMultiSelect<T>({
  component,
  ...props
}: Omit<MultipleSelectProps<string, T>, "multiple"> & {
  readonly component: string;
}) {
  const reporter = useEventReporter(component);
  return (
    <Select<string, T>
      multiple
      onFocus={reporter("onFocus")}
      onChange={reporter("onChange")}
      onValidate={reporter("onValidate")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
      onClear={(event) => {
        reporter("onClear")({ ...event, value: null, text: "" });
      }}
      onOpenChange={(change) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      }}
      onLoadError={(event) => {
        reporter("onLoadError")({
          value: event.query.text,
          text: String(event.error),
        });
      }}
      {...props}
    />
  );
}

/** A `Select` reporting all of its events to the log under `component`. */
function LoggedSelect<T>({
  component,
  onChange,
  onQueryChange,
  ...props
}: SingleSelectProps<string, T> & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <Select<string, T>
      onFocus={reporter("onFocus")}
      onInput={reporter("onInput")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={(event) => {
        reporter("onChange")(event);
        onChange?.(event);
      }}
      onValidate={reporter("onValidate")}
      onBeforeCommit={reporter("onBeforeCommit")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
      onClear={(event) => {
        reporter("onClear")({ ...event, value: null, text: "" });
      }}
      onOpenChange={(change) => {
        reporter("onOpenChange")({ value: change.open, source: change.reason });
      }}
      onQueryChange={(event) => {
        reporter("onQueryChange")({
          value: event.query,
          previousValue: event.previousQuery,
          source: event.source,
          nativeEvent: event.nativeEvent,
        });
        onQueryChange?.(event);
      }}
      onHighlightChange={(event) => {
        reporter("onHighlightChange")({
          value: event.option?.value ?? null,
          text: event.option?.label ?? "",
          source: event.by,
        });
      }}
      {...props}
    />
  );
}

const COUNTRY_ROWS: readonly (readonly [string, string, string])[] = [
  ["ar", "Argentina", "Americas"],
  ["au", "Australia", "Oceania"],
  ["at", "Austria", "Europe"],
  ["be", "Belgium", "Europe"],
  ["br", "Brazil", "Americas"],
  ["ca", "Canada", "Americas"],
  ["cl", "Chile", "Americas"],
  ["cn", "China", "Asia"],
  ["hr", "Croatia", "Europe"],
  ["cz", "Czechia", "Europe"],
  ["dk", "Denmark", "Europe"],
  ["eg", "Egypt", "Africa"],
  ["fi", "Finland", "Europe"],
  ["fr", "France", "Europe"],
  ["de", "Germany", "Europe"],
  ["gr", "Greece", "Europe"],
  ["in", "India", "Asia"],
  ["id", "Indonesia", "Asia"],
  ["ie", "Ireland", "Europe"],
  ["it", "Italy", "Europe"],
  ["jp", "Japan", "Asia"],
  ["ke", "Kenya", "Africa"],
  ["mx", "Mexico", "Americas"],
  ["ma", "Morocco", "Africa"],
  ["nl", "Netherlands", "Europe"],
  ["nz", "New Zealand", "Oceania"],
  ["mk", "North Macedonia", "Europe"],
  ["no", "Norway", "Europe"],
  ["pl", "Poland", "Europe"],
  ["pt", "Portugal", "Europe"],
  ["kr", "South Korea", "Asia"],
  ["za", "South Africa", "Africa"],
  ["es", "Spain", "Europe"],
  ["se", "Sweden", "Europe"],
  ["ch", "Switzerland", "Europe"],
  ["tr", "Türkiye", "Asia"],
  ["gb", "United Kingdom", "Europe"],
  ["us", "United States", "Americas"],
];

const COUNTRIES: readonly ChoiceOption<string>[] = COUNTRY_ROWS.map(
  ([value, label, continent]) => ({
    value,
    label,
    description: continent,
    keywords: [value],
  }),
);

const GROUPED_COUNTRIES: readonly ChoiceOption<string>[] = [
  ...new Set(COUNTRY_ROWS.map(([, , continent]) => continent)),
]
  .sort()
  .flatMap((continent) =>
    COUNTRY_ROWS.filter((row) => row[2] === continent).map(
      ([value, label]) => ({ value, label, group: continent }),
    ),
  );

/** Shipping methods, two of them out of service. */
const SHIPPING: readonly ChoiceOption<string>[] = [
  { value: "standard", label: "Standard", description: "3 to 5 working days" },
  { value: "express", label: "Express", description: "Next working day" },
  {
    value: "same-day",
    label: "Same day",
    description: "Order before noon",
    disabled: true,
  },
  { value: "pickup", label: "Pick up in store" },
  { value: "freight", label: "Freight", disabled: true },
];

const ACCOUNT_COLUMNS: readonly OptionColumn[] = [
  { id: "code", header: "Code", width: "5rem" },
  { id: "label", header: "Account" },
  { id: "type", header: "Type", width: "7rem" },
  { id: "balance", header: "Balance", width: "7rem", align: "end" },
];

const ACCOUNTS: readonly ChoiceOption<string>[] = [
  ["1000", "Cash at bank", "Asset", "48,210.00"],
  ["1100", "Accounts receivable", "Asset", "12,940.50"],
  ["1200", "Inventory", "Asset", "31,005.75"],
  ["2000", "Accounts payable", "Liability", "9,870.20"],
  ["2100", "VAT payable", "Liability", "3,412.00"],
  ["3000", "Share capital", "Equity", "50,000.00"],
  ["4000", "Sales", "Income", "182,300.00"],
  ["5000", "Cost of goods sold", "Expense", "97,640.10"],
  ["6100", "Rent", "Expense", "18,000.00"],
  ["6200", "Salaries", "Expense", "64,250.00"],
].map(([code = "", label = "", type = "", balance = ""]) => ({
  value: code,
  label,
  group: type,
  columns: { code, type, balance },
  keywords: [code],
}));

interface Person {
  readonly email: string;
  readonly team: string;
}

const PEOPLE: readonly ChoiceOption<string, Person>[] = [
  ["ada", "Ada Lovelace", "ada@example.com", "Research"],
  ["grace", "Grace Hopper", "grace@example.com", "Compilers"],
  ["alan", "Alan Turing", "alan@example.com", "Research"],
  ["edsger", "Edsger Dijkstra", "edsger@example.com", "Algorithms"],
  ["barbara", "Barbara Liskov", "barbara@example.com", "Languages"],
].map(([value = "", label = "", email = "", team = ""]) => ({
  value,
  label,
  data: { email, team },
  keywords: [email],
}));

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("");
}

/** 100 000 generated part numbers, built once the section asks for them. */
function partNumbers(): ChoiceOption<string>[] {
  const families = ["Bolt", "Nut", "Washer", "Bracket", "Hinge", "Spring"];
  return Array.from({ length: 100_000 }, (_, index) => {
    const code = `P-${String(index + 1).padStart(6, "0")}`;
    const family = families[index % families.length] ?? "Part";
    return {
      value: code,
      label: `${code} ${family} ${String((index % 40) + 4)} mm`,
    };
  });
}

interface Customer {
  readonly city: string;
}

/** 2 000 customers the fake server searches, in groups by legal form. */
const CUSTOMERS: readonly ChoiceOption<string, Customer>[] = Array.from(
  { length: 2000 },
  (_, index) => {
    const names = ["Acme", "Globex", "Initech", "Umbrella", "Stark", "Wayne"];
    const kinds = ["Ltd", "GmbH", "Inc", "BV", "SA"];
    const cities = ["Skopje", "Berlin", "Austin", "Utrecht", "Lyon"];
    const name = names[index % names.length] ?? "Customer";
    const kind = kinds[index % kinds.length] ?? "";
    const city = cities[index % cities.length] ?? "";
    return {
      value: `c${String(index + 1)}`,
      label: `${name} ${String(Math.floor(index / names.length) + 1)} ${kind}`,
      group: kind,
      data: { city },
      columns: { number: String(10_000 + index), city },
    };
  },
).sort((a, b) => a.group.localeCompare(b.group));

const CUSTOMER_COLUMNS: readonly OptionColumn[] = [
  { id: "label", header: "Customer" },
  { id: "number", header: "No.", width: "4.5rem", align: "end" },
  { id: "city", header: "City", width: "5rem" },
];

/** Resolves after `ms`, or rejects with an `AbortError` once `signal` aborts. */
export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

/**
 * A fake server over `CUSTOMERS`: each search answers a page of 50 after
 * `delay`, or fails, and the input aborts one a newer search replaces.
 */
function customerSource(
  delay: number,
  fail: boolean,
): OptionSource<ChoiceOption<string, Customer>> {
  return {
    search: async ({ text, cursor, pageSize, signal }) => {
      await wait(delay, signal);
      if (fail) {
        throw new Error("The customers could not be loaded");
      }
      const folded = text.trim().toLowerCase();
      const found = CUSTOMERS.filter((customer) =>
        customer.label.toLowerCase().includes(folded),
      );
      const start = typeof cursor === "number" ? cursor : 0;
      const end = start + pageSize;
      return {
        options: found.slice(start, end),
        next: end < found.length ? end : null,
        total: found.length,
      };
    },
    resolve: async (keys, { signal }) => {
      await wait(delay, signal);
      return CUSTOMERS.filter((customer) => keys.includes(customer.value));
    },
    allKeys: async ({ text }, signal) => {
      await wait(delay, signal);
      const folded = text.trim().toLowerCase();
      return CUSTOMERS.filter((customer) =>
        customer.label.toLowerCase().includes(folded),
      ).map((customer) => customer.value);
    },
  };
}

const TAGS: readonly ChoiceOption<string>[] = [
  "urgent",
  "follow-up",
  "invoice",
  "wholesale",
  "export",
].map((tag) => ({ value: tag, label: tag }));

/**
 * `Select` in every state: select-only and searchable countries, groups,
 * descriptions with disabled options, accounts in columns, people drawn by
 * `renderOption`, 100 000 part numbers, customers in groups and columns
 * from a slow or failing fake server, several values with chips, limits,
 * select all and created tags, and free text. The page controls apply as
 * everywhere.
 */
export function SelectDemo() {
  const [searchable, setSearchable] = useState(false);
  const [clearable, setClearable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showParts, setShowParts] = useState(false);
  const [slow, setSlow] = useState(true);
  const [fail, setFail] = useState(false);
  const [limited, setLimited] = useState(false);
  const [tags, setTags] = useState(TAGS);
  const parts = useMemo(() => (showParts ? partNumbers() : []), [showParts]);
  const customers = useMemo(
    () => customerSource(slow ? 1500 : 300, fail),
    [slow, fail],
  );

  return (
    <DemoSection
      title="Select"
      description="A choice from a list. Select-only opens on a press, ↓, Alt+↓, F4, Enter, Space or a letter; searchable filters as you type. Enter or Tab chooses, Escape closes, Delete clears."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Searchable"
              checked={searchable}
              onChange={setSearchable}
            />
            <Toggle
              label="Clearable"
              checked={clearable}
              onChange={setClearable}
            />
            <Toggle label="Loading" checked={loading} onChange={setLoading} />
          </div>
          <DemoField label="Country" className="max-w-sm">
            <LoggedSelect
              component="Select"
              name="country"
              options={COUNTRIES}
              searchable={searchable}
              clearable={clearable}
              loading={loading}
              placeholder="Choose a country"
              defaultValue="mk"
            />
          </DemoField>
        </div>
        <DemoGroup title="Options">
          <DemoField label="Country by continent">
            <LoggedSelect
              component="Select: Country by continent"
              options={GROUPED_COUNTRIES}
              searchable
              placeholder="Search countries"
            />
          </DemoField>
          <DemoField label="Shipping">
            <LoggedSelect
              component="Select: Shipping"
              options={SHIPPING}
              defaultValue="standard"
            />
          </DemoField>
          <DemoField label="Ledger account">
            <LoggedSelect
              component="Select: Ledger account"
              options={ACCOUNTS}
              columns={ACCOUNT_COLUMNS}
              matchFields={["label", "keywords", "type"]}
              searchable
              clearable
              placeholder="Code or name"
            />
          </DemoField>
          <DemoField label="Reviewer">
            <LoggedSelect<Person>
              component="Select: Reviewer"
              options={PEOPLE}
              defaultValue="grace"
              renderValue={([person]) =>
                person === undefined
                  ? null
                  : `${person.label} (${person.data?.team ?? ""})`
              }
              renderOption={(person) => (
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex size-6 flex-none items-center justify-center rounded-full bg-gridkit-selected-strong text-xs font-semibold"
                  >
                    {initials(person.label)}
                  </span>
                  <span className="flex flex-col">
                    <span>{person.label}</span>
                    <span className="text-xs text-gridkit-fg-muted">
                      {person.data?.email}
                    </span>
                  </span>
                </span>
              )}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="Large and remote lists">
          <div className="flex flex-col gap-2">
            <Toggle
              label="Build 100 000 part numbers"
              checked={showParts}
              onChange={setShowParts}
            />
            <DemoField label="Part">
              <LoggedSelect
                component="Select: Part"
                options={parts}
                searchable
                clearable
                placeholder={
                  showParts ? "Search parts" : "Build the list first"
                }
              />
            </DemoField>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex gap-4">
              <Toggle label="Slow (1.5 s)" checked={slow} onChange={setSlow} />
              <Toggle label="Fail" checked={fail} onChange={setFail} />
            </div>
            <DemoField label="Customer" className="max-w-md">
              <LoggedSelect<Customer>
                component="Select: Customer"
                source={customers}
                columns={CUSTOMER_COLUMNS}
                searchable
                clearable
                placeholder="Search customers"
                defaultValue="c42"
              />
            </DemoField>
            <DemoField label="Key accounts" className="max-w-md">
              <LoggedMultiSelect<Customer>
                component="Select: Key accounts"
                source={customers}
                searchable
                selectAll
                placeholder="Search customers"
                defaultValue={["c7", "c1999", "c99999"]}
              />
            </DemoField>
          </div>
        </DemoGroup>
        <DemoGroup title="Several values">
          <div className="flex flex-col gap-2">
            <Toggle label="At most 5" checked={limited} onChange={setLimited} />
            <DemoField label="Markets" className="max-w-sm">
              <LoggedMultiSelect
                component="Select: Markets"
                name="markets"
                options={GROUPED_COUNTRIES}
                searchable
                clearable
                selectAll
                maxCount={limited ? 5 : undefined}
                placeholder="Choose markets"
                defaultValue={["mk", "de", "nl", "jp", "us", "br"]}
              />
            </DemoField>
          </div>
          <DemoField label="Languages">
            <LoggedMultiSelect
              component="Select: Languages"
              options={COUNTRIES}
              minCount={2}
              maxChips={2}
              placeholder="At least two"
            />
          </DemoField>
          <DemoField label="Tags">
            <LoggedMultiSelect
              component="Select: Tags"
              options={tags}
              searchable
              placeholder="Add tags"
              onCreate={({ text }) => {
                const tag = { value: text.toLowerCase(), label: text };
                setTags((current) => [...current, tag]);
                return tag;
              }}
            />
          </DemoField>
          <DemoField label="City">
            <LoggedSelect
              component="Select: City"
              options={COUNTRIES.map((country) => ({
                value: country.label,
                label: country.label,
              }))}
              searchable
              allowCustomValue
              placeholder="A country, or any text"
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="States">
          <DemoField label="Region" required>
            <LoggedSelect
              component="Select: Region"
              options={GROUPED_COUNTRIES}
              placeholder="Required"
            />
          </DemoField>
          <DemoField
            label="Warehouse"
            message={{ text: "This warehouse is closing", severity: "warning" }}
          >
            <LoggedSelect
              component="Select: Warehouse"
              options={COUNTRIES}
              defaultValue="nl"
            />
          </DemoField>
          <DemoField label="Origin" mode="display">
            <LoggedSelect
              component="Select: Origin"
              options={COUNTRIES}
              defaultValue="jp"
            />
          </DemoField>
          <DemoField label="Destination" readOnly>
            <LoggedSelect
              component="Select: Destination"
              options={COUNTRIES}
              defaultValue="br"
              searchable
            />
          </DemoField>
          <DemoField label="Carrier country" disabled>
            <LoggedSelect
              component="Select: Carrier country"
              options={COUNTRIES}
              defaultValue="de"
            />
          </DemoField>
          <DemoField label="Customs office" labelPosition="floating">
            <LoggedSelect
              component="Select: Customs office"
              options={COUNTRIES}
              searchable
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
