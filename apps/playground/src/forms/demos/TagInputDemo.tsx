import { useState } from "react";
import {
  TagInput,
  type ChoiceOption,
  type InvalidTags,
  type TagInputProps,
} from "@gridkitjs/forms";
import { emailRule } from "@gridkitjs/forms-core";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `TagInput` reporting all of its events to the log under `component`. */
function LoggedTagInput(props: TagInputProps & { readonly component: string }) {
  const { component, ...rest } = props;
  const reporter = useEventReporter(component);
  return (
    <TagInput
      onFocus={reporter("onFocus")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={reporter("onChange")}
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
      }}
      {...rest}
    />
  );
}

const EMAIL = emailRule();

/** People the recipients field suggests, matched by name or address. */
const COLLEAGUES: readonly ChoiceOption<string>[] = [
  ["ada@example.com", "Ada Lovelace"],
  ["alan@example.com", "Alan Turing"],
  ["barbara@example.com", "Barbara Liskov"],
  ["edsger@example.com", "Edsger Dijkstra"],
  ["grace@example.com", "Grace Hopper"],
  ["katherine@example.com", "Katherine Johnson"],
  ["margaret@example.com", "Margaret Hamilton"],
].map(([address = "", name = ""]) => ({
  value: address,
  label: address,
  description: name,
  keywords: [name],
}));

const TOPICS: readonly ChoiceOption<string>[] = [
  "accessibility",
  "billing",
  "bug",
  "documentation",
  "feature request",
  "performance",
  "security",
  "onboarding",
].map((topic) => ({ value: topic, label: topic }));

/** A tag is a lowercase word or words joined by hyphens. */
function slug(text: string): string | null {
  const tag = text
    .trim()
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return tag === "" ? null : tag;
}

/**
 * `TagInput` in every state: e-mail recipients checked as they are added,
 * kept and marked or refused, with suggestions; topics from a list; tags
 * read through `parseTag`; a limit; and the field states. The page
 * controls apply as everywhere.
 */
export function TagInputDemo() {
  const [invalidTags, setInvalidTags] = useState<InvalidTags>("mark");
  const [suggest, setSuggest] = useState(true);
  const [clearable, setClearable] = useState(true);
  const [addOnBlur, setAddOnBlur] = useState(true);

  return (
    <DemoSection
      title="TagInput"
      description="Text that becomes tags. Enter, a comma or a semicolon ends a tag, a paste of several lines makes several, and leaving the box keeps the text as one. Backspace in an empty box moves to the last tag; Delete or Backspace on a tag removes it."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Refuse invalid addresses"
              checked={invalidTags === "refuse"}
              onChange={(refuse) => {
                setInvalidTags(refuse ? "refuse" : "mark");
              }}
            />
            <Toggle
              label="Suggest colleagues"
              checked={suggest}
              onChange={setSuggest}
            />
            <Toggle
              label="Clearable"
              checked={clearable}
              onChange={setClearable}
            />
            <Toggle
              label="Add on leaving"
              checked={addOnBlur}
              onChange={setAddOnBlur}
            />
          </div>
          <DemoField label="To" className="max-w-md">
            <LoggedTagInput
              component="TagInput"
              name="to"
              options={suggest ? COLLEAGUES : undefined}
              validateTag={EMAIL}
              invalidTags={invalidTags}
              separators={[",", ";"]}
              clearable={clearable}
              addOnBlur={addOnBlur}
              inputMode="email"
              placeholder="Add recipients"
              defaultValue={["grace@example.com", "not-an-address"]}
            />
          </DemoField>
        </div>
        <DemoGroup title="Tags">
          <DemoField label="Topics">
            <LoggedTagInput
              component="TagInput: Topics"
              options={TOPICS}
              placeholder="Pick or type topics"
              defaultValue={["bug", "performance"]}
            />
          </DemoField>
          <DemoField label="Keywords" description="Read as lowercase slugs">
            <LoggedTagInput
              component="TagInput: Keywords"
              parseTag={slug}
              separators={[",", " "]}
              placeholder="Words, spaces end a tag"
            />
          </DemoField>
          <DemoField label="Labels" description="At most three">
            <LoggedTagInput
              component="TagInput: Labels"
              maxCount={3}
              defaultValue={["urgent", "wholesale"]}
            />
          </DemoField>
          <DemoField label="Repeated readings">
            <LoggedTagInput
              component="TagInput: Repeated readings"
              allowDuplicates
              inputMode="decimal"
              maxChips={4}
              defaultValue={["12.5", "12.5", "13.1", "12.9", "12.5", "13.0"]}
            />
          </DemoField>
        </DemoGroup>
        <DemoGroup title="States">
          <DemoField label="Reviewers" required>
            <LoggedTagInput
              component="TagInput: Reviewers"
              options={COLLEAGUES}
              validateTag={EMAIL}
              placeholder="Required"
            />
          </DemoField>
          <DemoField
            label="Cc"
            message={{
              text: "External recipients see the thread",
              severity: "warning",
            }}
          >
            <LoggedTagInput
              component="TagInput: Cc"
              validateTag={EMAIL}
              defaultValue={["partner@example.org"]}
            />
          </DemoField>
          <DemoField label="Sent to" mode="display">
            <LoggedTagInput
              component="TagInput: Sent to"
              defaultValue={["ada@example.com", "alan@example.com"]}
            />
          </DemoField>
          <DemoField label="Owners" readOnly>
            <LoggedTagInput
              component="TagInput: Owners"
              defaultValue={["barbara@example.com", "edsger@example.com"]}
            />
          </DemoField>
          <DemoField label="Archived tags" disabled>
            <LoggedTagInput
              component="TagInput: Archived tags"
              defaultValue={["2023", "closed"]}
            />
          </DemoField>
          <DemoField label="Bcc" labelPosition="floating">
            <LoggedTagInput
              component="TagInput: Bcc"
              options={COLLEAGUES}
              validateTag={EMAIL}
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
