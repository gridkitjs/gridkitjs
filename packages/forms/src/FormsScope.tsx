import type { FormsMessages, ShowMessages } from "@gridkitjs/forms-core";
import { useMemo, type ReactNode } from "react";
import { FieldContext } from "./field/fieldContext";
import { FormContext } from "./form/formContext";
import {
  FormSettingsProvider,
  resetFormSettings,
  resolveFormSettings,
  useFormSettings,
  type Density,
} from "./settings";

export interface FormsScopeProps {
  /** The inputs' locale; the one from above by default. */
  readonly locale?: Intl.LocalesArgument;
  /** Strings laid over the ones from above. */
  readonly messages?: Partial<FormsMessages> | undefined;
  readonly density?: Density | undefined;
  /** When an input's own messages show; the timing from above by default. */
  readonly showMessages?: ShowMessages | undefined;
  readonly children?: ReactNode;
}

/**
 * Draws its inputs apart from any form around it, for a renderer whose
 * inputs are its own, such as a grid's filter menu inside an app's form.
 * They belong to no `Form` or `Field`, so a form neither lists their
 * messages nor reveals them on a submit, and they are in edit mode,
 * neither read-only nor disabled, with the default label position and
 * necessity indicator, whatever a form around them sets. They take the
 * locale, strings, density and message timing from above unless given.
 */
export function FormsScope({
  locale,
  messages,
  density,
  showMessages,
  children,
}: FormsScopeProps) {
  const parent = useFormSettings();
  const settings = useMemo(
    () =>
      resolveFormSettings(resetFormSettings(parent), {
        locale,
        messages,
        density,
        showMessages,
      }),
    [parent, locale, messages, density, showMessages],
  );
  return (
    <FormContext value={null}>
      <FieldContext value={null}>
        <FormSettingsProvider settings={settings}>
          {children}
        </FormSettingsProvider>
      </FieldContext>
    </FormContext>
  );
}
