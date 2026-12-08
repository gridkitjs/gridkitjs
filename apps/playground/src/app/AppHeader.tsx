import { useEffect, useState } from "react";
import { Select, ToggleGroup, type ToggleOption } from "@gridkitjs/forms";
import {
  DEFAULT_PRESET,
  PRESET_PARAM,
  presetOrDefault,
  presets,
  usePresetStyle,
} from "../presets";

export type AppLocale = "en-US" | "de-DE";

type ColorScheme = "system" | "light" | "dark";

const LOCALES: readonly ToggleOption<AppLocale>[] = [
  { value: "en-US", label: "English (US)" },
  { value: "de-DE", label: "Deutsch" },
];

const SCHEMES: readonly ToggleOption<ColorScheme>[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const PRESET_OPTIONS = presets.map(({ id, label }) => ({ value: id, label }));

/** Loads the preset chosen, keeping it in the URL as the other pages do. */
function usePreset() {
  const [preset, setPreset] = useState(() =>
    presetOrDefault(
      new URLSearchParams(window.location.search).get(PRESET_PARAM),
    ),
  );
  usePresetStyle(preset);
  const choose = (next: string) => {
    setPreset(next);
    const url = new URL(window.location.href);
    if (next === DEFAULT_PRESET) {
      url.searchParams.delete(PRESET_PARAM);
    } else {
      url.searchParams.set(PRESET_PARAM, next);
    }
    window.history.replaceState(null, "", url);
  };
  return [preset, choose] as const;
}

/** Puts the document in the colour scheme chosen, or leaves it to the system's. */
function useColorScheme(scheme: ColorScheme) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("gridkit-light", scheme === "light");
    root.classList.toggle("gridkit-dark", scheme === "dark");
  }, [scheme]);
}

export interface AppHeaderProps {
  readonly locale: AppLocale;
  readonly onLocaleChange: (locale: AppLocale) => void;
}

/** The app's banner: its name, and the language, theme preset and colour scheme the page is shown in. */
export function AppHeader({ locale, onLocaleChange }: AppHeaderProps) {
  const [preset, choosePreset] = usePreset();
  const [scheme, setScheme] = useState<ColorScheme>("system");
  useColorScheme(scheme);

  return (
    <header className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-gridkit-line px-6 py-4">
      <div className="me-auto">
        <h1 className="text-xl font-bold">Orders back office</h1>
        <p className="text-sm text-gridkit-fg-muted">
          Find an order, fix it in the panel and save it back to the grid.
        </p>
      </div>
      <ToggleGroup
        aria-label="Language"
        options={LOCALES}
        appearance="segmented"
        required
        value={locale}
        onChange={({ value }) => {
          if (value !== null) {
            onLocaleChange(value);
          }
        }}
      />
      <div className="w-44">
        <Select
          label="Theme preset"
          options={PRESET_OPTIONS}
          value={preset}
          onChange={({ value }) => {
            choosePreset(value ?? DEFAULT_PRESET);
          }}
        />
      </div>
      <ToggleGroup
        aria-label="Colour scheme"
        options={SCHEMES}
        appearance="segmented"
        required
        value={scheme}
        onChange={({ value }) => {
          if (value !== null) {
            setScheme(value);
          }
        }}
      />
    </header>
  );
}
