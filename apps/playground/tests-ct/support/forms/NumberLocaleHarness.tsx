import { useState, type MouseEvent } from "react";
import {
  AmountInput,
  FormsProvider,
  NumberInput,
  PercentInput,
} from "@gridkitjs/forms";

export interface NumberLocaleHarnessProps {
  /** The locales "Switch locale" goes through, in turn; the first shows first. */
  readonly locales?: readonly string[];
}

/** Keeps focus where it is, as a toolbar button would. */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

/**
 * A `FormsProvider` around "Price" (two fixed decimals, 239), "Total" (a
 * euro amount, 1434), "Rate" (a percent, 0.125) and "Shipping" (an
 * `AmountInput` in euros, 4.5), with a "Switch locale" button that keeps
 * focus where it is and moves the provider to the next locale, shown in
 * the "Locale" output.
 */
export default function NumberLocaleHarness({
  locales = ["de-DE", "en-US"],
}: NumberLocaleHarnessProps) {
  const [turn, setTurn] = useState(0);
  const locale = locales[turn % locales.length];
  return (
    <FormsProvider locale={locale}>
      <NumberInput label="Price" fractionDigits={2} defaultValue={239} />
      <NumberInput
        label="Total"
        currency="EUR"
        fractionDigits={2}
        defaultValue={1434}
      />
      <PercentInput label="Rate" defaultValue={0.125} />
      <AmountInput
        label="Shipping"
        currency="EUR"
        defaultValue={{ amount: 4.5, currency: "EUR" }}
      />
      <button
        type="button"
        onMouseDown={keepFocus}
        onClick={() => {
          setTurn((count) => count + 1);
        }}
      >
        Switch locale
      </button>
      <output aria-label="Locale">{locale}</output>
    </FormsProvider>
  );
}
