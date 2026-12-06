import { useState } from "react";
import {
  ToggleGroup,
  type MultipleToggleGroupProps,
  type SingleToggleGroupProps,
  type ToggleGroupAppearance,
  type ToggleOption,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `ToggleGroup` holding one value, reporting its events under `component`. */
function LoggedToggleGroup({
  component,
  ...props
}: SingleToggleGroupProps<string> & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <ToggleGroup<string>
      onFocus={reporter("onFocus")}
      onBeforeChange={reporter("onBeforeChange")}
      onChange={reporter("onChange")}
      onValidate={reporter("onValidate")}
      onCommit={reporter("onCommit")}
      onBlur={reporter("onBlur")}
      {...props}
    />
  );
}

/** A `ToggleGroup` with `multiple`, reporting its events under `component`. */
function LoggedMultiToggleGroup({
  component,
  ...props
}: Omit<MultipleToggleGroupProps<string>, "multiple"> & {
  readonly component: string;
}) {
  const reporter = useEventReporter(component);
  return (
    <ToggleGroup<string>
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

/** Lines of text, as a text-alignment icon draws them. */
function LinesIcon({ widths, start }: { widths: number[]; start: number[] }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
      {widths.map((width, index) => (
        <line
          key={index}
          x1={start[index] ?? 2}
          x2={(start[index] ?? 2) + width}
          y1={3 + index * 3.5}
          y2={3 + index * 3.5}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

const ALIGNMENT: readonly ToggleOption<string>[] = [
  {
    value: "start",
    label: "Align start",
    icon: <LinesIcon widths={[12, 8, 12, 6]} start={[2, 2, 2, 2]} />,
    iconOnly: true,
  },
  {
    value: "center",
    label: "Center",
    icon: <LinesIcon widths={[12, 8, 12, 6]} start={[2, 4, 2, 5]} />,
    iconOnly: true,
  },
  {
    value: "end",
    label: "Align end",
    icon: <LinesIcon widths={[12, 8, 12, 6]} start={[2, 6, 2, 8]} />,
    iconOnly: true,
  },
  {
    value: "justify",
    label: "Justify",
    icon: <LinesIcon widths={[12, 12, 12, 12]} start={[2, 2, 2, 2]} />,
    iconOnly: true,
  },
];

const STYLES: readonly ToggleOption<string>[] = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" },
  { value: "strike", label: "Strikethrough", disabled: true },
];

const VIEWS: readonly ToggleOption<string>[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

/**
 * `ToggleGroup` in every state: a text-alignment segmented control with
 * icons, text styles pressed independently, a required calendar view
 * (a radio group), a vertical group, and the error and display states.
 * The page controls apply as everywhere.
 */
export function ToggleGroupDemo() {
  const [appearance, setAppearance] =
    useState<ToggleGroupAppearance>("segmented");
  const [required, setRequired] = useState(true);

  return (
    <DemoSection
      title="ToggleGroup"
      description="Buttons that press on and off. Required with one value it is a radio group whose arrows choose; otherwise the arrows move and Space or Enter presses."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <Toggle
              label="Segmented"
              checked={appearance === "segmented"}
              onChange={(checked) => {
                setAppearance(checked ? "segmented" : "toggle");
              }}
            />
            <Toggle
              label="Alignment required"
              checked={required}
              onChange={setRequired}
            />
          </div>
          <DemoField label="Text alignment" required={required}>
            <LoggedToggleGroup
              component="ToggleGroup"
              name="alignment"
              options={ALIGNMENT}
              appearance={appearance}
              defaultValue="start"
            />
          </DemoField>
        </div>
        <DemoGroup title="States">
          <DemoField label="Text style">
            <LoggedMultiToggleGroup
              component="ToggleGroup: Style"
              options={STYLES}
              defaultValue={["bold"]}
            />
          </DemoField>
          <DemoField label="Calendar view" required>
            <LoggedToggleGroup
              component="ToggleGroup: View"
              options={VIEWS}
              appearance="segmented"
              defaultValue="week"
            />
          </DemoField>
          <DemoField label="Layers">
            <LoggedMultiToggleGroup
              component="ToggleGroup: Layers"
              options={[
                { value: "grid", label: "Grid" },
                { value: "guides", label: "Guides" },
                { value: "rulers", label: "Rulers" },
              ]}
              orientation="vertical"
            />
          </DemoField>
          <DemoField label="Billing period" required>
            <LoggedToggleGroup
              component="ToggleGroup: Billing"
              options={[
                { value: "monthly", label: "Monthly" },
                { value: "yearly", label: "Yearly" },
              ]}
              message={{ text: "Choose a period.", severity: "error" }}
            />
          </DemoField>
          <DemoField label="View (display)" mode="display">
            <LoggedToggleGroup
              component="ToggleGroup: Display"
              options={VIEWS}
              defaultValue="month"
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
