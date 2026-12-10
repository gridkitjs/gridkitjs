import { Select, ToggleGroup, type ToggleOption } from "@gridkitjs/forms";
import { COLOR_SCHEMES } from "../forms/settings";
import { DEFAULT_PRESET, presets } from "../presets";
import type { AppLocale, AppSettings } from "./appSettings";

const LOCALES: readonly ToggleOption<AppLocale>[] = [
  { value: "en-US", label: "English (US)" },
  { value: "de-DE", label: "Deutsch" },
];

const PRESET_OPTIONS = presets.map(({ id, label }) => ({ value: id, label }));

export interface AppHeaderProps {
  readonly settings: AppSettings;
  readonly onChange: (changes: Partial<AppSettings>) => void;
}

/** The app's banner: its name, and the language, theme preset and colour scheme the page is shown in. */
export function AppHeader({ settings, onChange }: AppHeaderProps) {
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
        value={settings.locale}
        onChange={({ value }) => {
          if (value !== null) {
            onChange({ locale: value });
          }
        }}
      />
      <div className="w-44">
        <Select
          label="Theme preset"
          options={PRESET_OPTIONS}
          value={settings.preset}
          onChange={({ value }) => {
            onChange({ preset: value ?? DEFAULT_PRESET });
          }}
        />
      </div>
      <ToggleGroup
        aria-label="Colour scheme"
        options={COLOR_SCHEMES}
        appearance="segmented"
        required
        value={settings.colorScheme}
        onChange={({ value }) => {
          if (value !== null) {
            onChange({ colorScheme: value });
          }
        }}
      />
    </header>
  );
}
