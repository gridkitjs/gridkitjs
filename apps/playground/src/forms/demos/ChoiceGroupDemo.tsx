import { useState } from "react";
import {
  ChoiceGroup,
  type ChoiceGroupAppearance,
  type ChoiceOption,
  type MultipleChoiceGroupProps,
  type SingleChoiceGroupProps,
} from "@gridkitjs/forms";
import { DemoSection } from "../DemoSection";
import { useEventReporter } from "../eventLog";
import { DemoField, DemoGroup } from "./DemoField";
import { Toggle } from "./TextInputDemo";

/** A `ChoiceGroup` of radios reporting its events under `component`. */
function LoggedChoiceGroup({
  component,
  ...props
}: SingleChoiceGroupProps<string> & { readonly component: string }) {
  const reporter = useEventReporter(component);
  return (
    <ChoiceGroup<string>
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

/** A `ChoiceGroup` of checkboxes reporting its events under `component`. */
function LoggedCheckboxGroup({
  component,
  ...props
}: Omit<MultipleChoiceGroupProps<string>, "multiple"> & {
  readonly component: string;
}) {
  const reporter = useEventReporter(component);
  return (
    <ChoiceGroup<string>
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

/** Shipping methods with what each costs, one out of service. */
const SHIPPING: readonly ChoiceOption<string>[] = [
  {
    value: "standard",
    label: "Standard",
    description: "3 to 5 working days, free over €50",
  },
  { value: "express", label: "Express", description: "Next working day, €9" },
  {
    value: "same-day",
    label: "Same day",
    description: "Order before noon, not available in your area",
    disabled: true,
  },
  {
    value: "pickup",
    label: "Pick up in store",
    description: "Ready in 2 hours, free",
  },
];

const NOTIFICATIONS: readonly ChoiceOption<string>[] = [
  { value: "mentions", label: "Mentions", description: "Someone names you" },
  { value: "replies", label: "Replies to my comments" },
  { value: "assigned", label: "Tasks assigned to me" },
  { value: "digest", label: "Weekly digest" },
  {
    value: "security",
    label: "Security alerts",
    description: "Always sent",
    disabled: true,
  },
];

const SIZES: readonly ChoiceOption<string>[] = ["XS", "S", "M", "L", "XL"].map(
  (size) => ({ value: size, label: size, disabled: size === "XS" }),
);

const APPEARANCES: readonly ChoiceGroupAppearance[] = [
  "plain",
  "card",
  "button",
];

/**
 * `ChoiceGroup` in every appearance: shipping methods as cards with
 * descriptions, notification checkboxes, sizes as buttons, and the
 * horizontal, required, error and display states. The page controls
 * apply as everywhere.
 */
export function ChoiceGroupDemo() {
  const [appearance, setAppearance] = useState<ChoiceGroupAppearance>("card");
  const [horizontal, setHorizontal] = useState(false);

  return (
    <DemoSection
      title="ChoiceGroup"
      description="Radios for one value, checkboxes for several, drawn plain, as cards or as buttons. In a radio group the arrow keys move and choose; Space ticks a checkbox."
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
            <label className="flex items-center gap-2 text-sm">
              Appearance
              <select
                value={appearance}
                onChange={(event) => {
                  setAppearance(event.target.value as ChoiceGroupAppearance);
                }}
              >
                {APPEARANCES.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <Toggle
              label="Horizontal"
              checked={horizontal}
              onChange={setHorizontal}
            />
          </div>
          <DemoField label="Shipping method" className="max-w-xl">
            <LoggedChoiceGroup
              component="ChoiceGroup"
              name="shipping"
              options={SHIPPING}
              appearance={appearance}
              orientation={horizontal ? "horizontal" : "vertical"}
              defaultValue="standard"
            />
          </DemoField>
        </div>
        <DemoGroup title="States">
          <DemoField
            label="Email me about"
            description="Security alerts are always sent."
          >
            <LoggedCheckboxGroup
              component="ChoiceGroup: Notifications"
              name="notifications"
              options={NOTIFICATIONS}
              defaultValue={["mentions", "security"]}
            />
          </DemoField>
          <DemoField label="Size" required>
            <LoggedChoiceGroup
              component="ChoiceGroup: Size"
              options={SIZES}
              appearance="button"
              orientation="horizontal"
            />
          </DemoField>
          <DemoField label="Contact by">
            <LoggedCheckboxGroup
              component="ChoiceGroup: Contact"
              options={[
                { value: "email", label: "Email" },
                { value: "phone", label: "Phone" },
                { value: "post", label: "Post" },
              ]}
              orientation="horizontal"
              defaultValue={["email"]}
            />
          </DemoField>
          <DemoField label="Plan" required>
            <LoggedChoiceGroup
              component="ChoiceGroup: Plan"
              options={[
                { value: "free", label: "Free" },
                { value: "team", label: "Team" },
              ]}
              message={{ text: "Choose a plan.", severity: "error" }}
            />
          </DemoField>
          <DemoField label="Delivery (display)" mode="display">
            <LoggedChoiceGroup
              component="ChoiceGroup: Display"
              options={SHIPPING}
              defaultValue="express"
            />
          </DemoField>
        </DemoGroup>
      </div>
    </DemoSection>
  );
}
