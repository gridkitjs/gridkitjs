import {
  defaultFormsMessages,
  resolveFormsMessages,
  type FormsMessages,
  type ShowMessages,
} from "@gridkitjs/forms-core";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { noteCopy } from "./dev";

/** How tightly fields are drawn. */
export type Density = "compact" | "standard" | "comfortable";

/** `"display"` shows a field's value as text, with no control to operate. */
export type FieldMode = "edit" | "display";

/**
 * Where a field's label sits: above the control (`"top"`), inside it until
 * the field is focused or filled (`"floating"`), beside it (`"start"`), or
 * nowhere visible while still naming the control (`"hidden"`).
 */
export type LabelPosition = "top" | "floating" | "start" | "hidden";

/**
 * Which fields a label marks: required ones with an asterisk
 * (`"required"`), the others with "(optional)" (`"optional"`), or none.
 */
export type NecessityIndicator = "required" | "optional" | "none";

/** What every field under a level of a form shares, worked out for that level. */
export interface FormSettings {
  readonly mode: FieldMode;
  readonly density: Density;
  readonly labelPosition: LabelPosition;
  readonly necessityIndicator: NecessityIndicator;
  /** When a field's own messages show. */
  readonly showMessages: ShowMessages;
  readonly readOnly: boolean;
  readonly disabled: boolean;
  readonly locale: Intl.LocalesArgument;
  /** The app's strings, laid over the defaults; `undefined` for none. */
  readonly messageOverrides: Partial<FormsMessages> | undefined;
  /** Every string, the overrides laid over the defaults for `locale`. */
  readonly messages: FormsMessages;
  /**
   * The inputs are drawn inside another control, which draws their border
   * and focus ring: set by a `FormsScope` only.
   */
  readonly embedded: boolean;
}

/** What one level (a form, a section, a field) sets; `undefined` takes the level above's. */
export interface FormSettingsOverrides {
  readonly mode?: FieldMode | undefined;
  readonly density?: Density | undefined;
  readonly labelPosition?: LabelPosition | undefined;
  readonly necessityIndicator?: NecessityIndicator | undefined;
  readonly showMessages?: ShowMessages | undefined;
  readonly readOnly?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly locale?: Intl.LocalesArgument;
  readonly messages?: Partial<FormsMessages> | undefined;
}

const DEFAULT_SETTINGS: FormSettings = {
  mode: "edit",
  density: "standard",
  labelPosition: "top",
  necessityIndicator: "required",
  showMessages: "touched",
  readOnly: false,
  disabled: false,
  locale: undefined,
  messageOverrides: undefined,
  messages: defaultFormsMessages,
  embedded: false,
};

const FormSettingsContext = createContext<FormSettings>(DEFAULT_SETTINGS);

/** The settings of the nearest level above, or the defaults outside any. */
export function useFormSettings(): FormSettings {
  noteCopy();
  return useContext(FormSettingsContext);
}

/**
 * `overrides` laid over `parent`: the nearest level wins, except that
 * `readOnly` and `disabled` set anywhere above stay set.
 */
export function resolveFormSettings(
  parent: FormSettings,
  overrides: FormSettingsOverrides,
): FormSettings {
  const locale = overrides.locale ?? parent.locale;
  const messageOverrides =
    overrides.messages === undefined
      ? parent.messageOverrides
      : { ...parent.messageOverrides, ...overrides.messages };
  return {
    mode: overrides.mode ?? parent.mode,
    density: overrides.density ?? parent.density,
    labelPosition: overrides.labelPosition ?? parent.labelPosition,
    necessityIndicator:
      overrides.necessityIndicator ?? parent.necessityIndicator,
    showMessages: overrides.showMessages ?? parent.showMessages,
    readOnly: parent.readOnly || overrides.readOnly === true,
    disabled: parent.disabled || overrides.disabled === true,
    locale,
    messageOverrides,
    messages:
      locale === parent.locale && messageOverrides === parent.messageOverrides
        ? parent.messages
        : resolveFormsMessages(messageOverrides, locale),
    embedded: parent.embedded,
  };
}

/**
 * `parent` with what a form or field sets for the inputs it holds back at
 * the defaults: `mode`, `labelPosition`, `necessityIndicator`, `readOnly`
 * and `disabled`. What the whole page shares (the locale, the strings, the
 * density and the message timing) stays.
 */
export function resetFormSettings(parent: FormSettings): FormSettings {
  return {
    ...parent,
    mode: DEFAULT_SETTINGS.mode,
    labelPosition: DEFAULT_SETTINGS.labelPosition,
    necessityIndicator: DEFAULT_SETTINGS.necessityIndicator,
    readOnly: DEFAULT_SETTINGS.readOnly,
    disabled: DEFAULT_SETTINGS.disabled,
  };
}

/**
 * The settings of the level above with `overrides` laid over them,
 * memoized on each override, so a level re-rendering with the same props
 * re-renders none of its fields.
 */
export function useResolvedSettings(
  overrides: FormSettingsOverrides,
): FormSettings {
  const parent = useFormSettings();
  const {
    mode,
    density,
    labelPosition,
    necessityIndicator,
    showMessages,
    readOnly,
    disabled,
    locale,
    messages,
  } = overrides;
  return useMemo(
    () =>
      resolveFormSettings(parent, {
        mode,
        density,
        labelPosition,
        necessityIndicator,
        showMessages,
        readOnly,
        disabled,
        locale,
        messages,
      }),
    [
      parent,
      mode,
      density,
      labelPosition,
      necessityIndicator,
      showMessages,
      readOnly,
      disabled,
      locale,
      messages,
    ],
  );
}

/** Gives every field under it `settings`. */
export function FormSettingsProvider({
  settings,
  children,
}: {
  readonly settings: FormSettings;
  readonly children: ReactNode;
}) {
  return <FormSettingsContext value={settings}>{children}</FormSettingsContext>;
}
