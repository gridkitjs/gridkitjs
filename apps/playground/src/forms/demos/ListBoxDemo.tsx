import { useMemo, useState } from "react";
import {
  ListBox,
  type ChoiceOption,
  type MultipleListBoxProps,
  type SingleListBoxProps,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `ListBox` holding one value, reporting its events under `component`. */
function LoggedListBox({
  component,
  ...props
}: SingleListBoxProps<string> & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <ListBox<string>
      onFocus={reporter("onFocus")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={reporter("onChange")}
      onValidate={reporter("onValidate")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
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

/** A `ListBox` with `multiple`, reporting its events under `component`. */
function LoggedMultiListBox({
  component,
  ...props
}: Omit<MultipleListBoxProps<string>, "multiple"> & {
  readonly component: string;
}) {
  const reporter = useEventReporter(component);
  return (
    <ListBox<string>
      multiple
      onFocus={reporter("onFocus")}
      onChange={reporter("onChange")}
      onValidate={reporter("onValidate")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
      {...props}
    />
  );
}

const DEPARTMENTS = [
  "Engineering",
  "Finance",
  "Marketing",
  "Operations",
  "Sales",
] as const;

/** 10 000 employees in groups by department, built once the section asks. */
function employees(): ChoiceOption<string>[] {
  const first = ["Ana", "Ben", "Chen", "Dara", "Emil", "Fatima", "Goran"];
  const last = ["Ivanova", "Smith", "Okafor", "Novak", "Haddad", "Larsen"];
  return DEPARTMENTS.flatMap((department, d) =>
    Array.from({ length: 2000 }, (_, index) => {
      const n = d * 2000 + index;
      return {
        value: `e${String(n + 1)}`,
        label: `${first[n % first.length] ?? ""} ${last[Math.floor(n / first.length) % last.length] ?? ""} ${String(n + 1)}`,
        group: department,
      };
    }),
  );
}

const PRIORITIES: readonly ChoiceOption<string>[] = [
  { value: "low", label: "Low", description: "Whenever there is time" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High", description: "This week" },
  { value: "urgent", label: "Urgent", description: "Today" },
  { value: "blocked", label: "Blocked", disabled: true },
];

const COLUMNS: readonly ChoiceOption<string>[] = [
  "Name",
  "Email",
  "Department",
  "Start date",
  "Salary",
  "Manager",
  "Office",
].map((label) => ({ value: label.toLowerCase(), label }));

/**
 * `ListBox` in every state: a searchable list of 10 000 employees in
 * groups with several values and "Select all", a priority list whose
 * arrows choose, a limited list of columns, and the required, error and
 * display states. The page controls apply as everywhere.
 */
export function ListBoxDemo() {
  const [showPeople, setShowPeople] = useState(false);
  const [followsFocus, setFollowsFocus] = useState(true);
  const people = useMemo(() => (showPeople ? employees() : []), [showPeople]);

  return (
    <DemoSection
      title="ListBox"
      description="A list always in view. The arrows, Home, End and PageUp/PageDown move, typing jumps to a label; with several values Space ticks, Shift ticks a range and Ctrl+A ticks all. ↓ moves from the search box into the list."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="10 000 employees"
              checked={showPeople}
              onChange={setShowPeople}
            />
          </div>
          {showPeople && (
            <DemoField label="Attendees" className="max-w-md">
              <LoggedMultiListBox
                component="ListBox"
                name="attendees"
                options={people}
                searchable
                selectAll
                height="18rem"
                placeholder="Search employees"
              />
            </DemoField>
          )}
        </div>
        <DemoGroup title="States">
          <div className="flex flex-col gap-3">
            <Toggle
              label="Selection follows focus"
              checked={followsFocus}
              onChange={setFollowsFocus}
            />
            <DemoField label="Priority">
              <LoggedListBox
                component="ListBox: Priority"
                options={PRIORITIES}
                selectionFollowsFocus={followsFocus}
                defaultValue="normal"
              />
            </DemoField>
          </div>
          <DemoField label="Columns to export" description="Up to four.">
            <LoggedMultiListBox
              component="ListBox: Columns"
              options={COLUMNS}
              maxCount={4}
              defaultValue={["name", "email"]}
            />
          </DemoField>
          <DemoField label="Assignee" required>
            <LoggedListBox
              component="ListBox: Assignee"
              options={COLUMNS.slice(0, 3)}
              message={{ text: "Choose an assignee.", severity: "error" }}
              height="8rem"
            />
          </DemoField>
          <DemoField label="Priority (display)" mode="display">
            <LoggedListBox
              component="ListBox: Display"
              options={PRIORITIES}
              defaultValue="high"
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
