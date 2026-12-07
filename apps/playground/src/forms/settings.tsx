import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  Density,
  FieldMode,
  NecessityIndicator,
  ShowMessages,
} from "@gridkitjs/forms";
import {
  DEFAULT_PRESET,
  PRESET_PARAM,
  presetOrDefault,
  usePresetStyle,
} from "../presets";

export type ColorScheme = "system" | "light" | "dark";
export type Direction = "ltr" | "rtl";
export type FloatingLabel = "border" | "above";
/** What the page shows: a section per component, or every choice or number input in one form. */
export type PageView = "sections" | "choices" | "numbers" | "dates";

/**
 * What the page controls set. `necessityIndicator` says which labels are
 * marked: required ones with a star, the others in words, or none. The
 * page applies `preset`, `colorScheme`, `direction`, `locale` and
 * `floatingLabel` (as the theme's `gridkit-forms-floating-above`) to the
 * document, and gives every forms component `locale`, `density` and
 * `showMessages` through a `FormsProvider`; each section hands the rest
 * to the components it shows.
 */
export interface PlaygroundSettings {
  readonly preset: string;
  readonly colorScheme: ColorScheme;
  readonly direction: Direction;
  readonly density: Density;
  readonly mode: FieldMode;
  readonly necessityIndicator: NecessityIndicator;
  /** When every field's own messages show. */
  readonly showMessages: ShowMessages;
  /** Where a raised floating label sits: on the control's border, or above it. */
  readonly floatingLabel: FloatingLabel;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  /** A BCP 47 tag, for the components' `locale` and the page's `lang`. */
  readonly locale: string;
  readonly view: PageView;
}

export interface Option<T extends string> {
  readonly value: T;
  readonly label: string;
}

export const COLOR_SCHEMES: readonly Option<ColorScheme>[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const DENSITIES: readonly Option<Density>[] = [
  { value: "compact", label: "Compact" },
  { value: "standard", label: "Standard" },
  { value: "comfortable", label: "Comfortable" },
];

export const FIELD_MODES: readonly Option<FieldMode>[] = [
  { value: "edit", label: "Edit" },
  { value: "display", label: "Display" },
];

export const NECESSITY_INDICATORS: readonly Option<NecessityIndicator>[] = [
  { value: "required", label: "Required" },
  { value: "optional", label: "Optional" },
  { value: "none", label: "None" },
];

export const MESSAGE_TIMINGS: readonly Option<ShowMessages>[] = [
  { value: "touched", label: "Once touched" },
  { value: "input", label: "While typing" },
  { value: "submit", label: "On submit" },
  { value: "always", label: "Always" },
];

export const FLOATING_LABELS: readonly Option<FloatingLabel>[] = [
  { value: "border", label: "On the border" },
  { value: "above", label: "Above" },
];

export const PAGE_VIEWS: readonly Option<PageView>[] = [
  { value: "sections", label: "Every component" },
  { value: "choices", label: "Choice inputs in a form" },
  { value: "numbers", label: "Number inputs in a form" },
  { value: "dates", label: "Date inputs in a form" },
];

const localeNames = new Intl.DisplayNames(["en"], { type: "language" });

// Locales that differ in digits, separators, date order and script.
export const LOCALES: readonly Option<string>[] = [
  "en-US",
  "en-GB",
  "de-DE",
  "fr-FR",
  "ar-EG",
  "he-IL",
  "hi-IN",
  "ja-JP",
].map((tag) => ({ value: tag, label: localeNames.of(tag) ?? tag }));

const DEFAULTS: PlaygroundSettings = {
  preset: DEFAULT_PRESET,
  colorScheme: "system",
  direction: "ltr",
  density: "standard",
  mode: "edit",
  necessityIndicator: "required",
  showMessages: "touched",
  floatingLabel: "border",
  disabled: false,
  readOnly: false,
  locale: "en-US",
  view: "sections",
};

const PARAMS: Readonly<Record<keyof PlaygroundSettings, string>> = {
  preset: PRESET_PARAM,
  colorScheme: "scheme",
  direction: "dir",
  density: "density",
  mode: "mode",
  necessityIndicator: "necessity",
  showMessages: "messages",
  floatingLabel: "floating",
  disabled: "disabled",
  readOnly: "readonly",
  locale: "locale",
  view: "view",
};

const TEXT_SETTINGS = [
  "preset",
  "colorScheme",
  "direction",
  "density",
  "mode",
  "necessityIndicator",
  "showMessages",
  "floatingLabel",
  "locale",
  "view",
] as const;

const FLAG_SETTINGS = ["disabled", "readOnly"] as const;

function optionOr<T extends string>(
  options: readonly Option<T>[],
  value: string | null,
  fallback: T,
): T {
  return options.find((option) => option.value === value)?.value ?? fallback;
}

function settingsFromUrl(): PlaygroundSettings {
  const params = new URLSearchParams(window.location.search);
  return {
    preset: presetOrDefault(params.get(PARAMS.preset)),
    colorScheme: optionOr(
      COLOR_SCHEMES,
      params.get(PARAMS.colorScheme),
      DEFAULTS.colorScheme,
    ),
    direction: params.get(PARAMS.direction) === "rtl" ? "rtl" : "ltr",
    density: optionOr(DENSITIES, params.get(PARAMS.density), DEFAULTS.density),
    mode: optionOr(FIELD_MODES, params.get(PARAMS.mode), DEFAULTS.mode),
    necessityIndicator: optionOr(
      NECESSITY_INDICATORS,
      params.get(PARAMS.necessityIndicator),
      DEFAULTS.necessityIndicator,
    ),
    showMessages: optionOr(
      MESSAGE_TIMINGS,
      params.get(PARAMS.showMessages),
      DEFAULTS.showMessages,
    ),
    floatingLabel: optionOr(
      FLOATING_LABELS,
      params.get(PARAMS.floatingLabel),
      DEFAULTS.floatingLabel,
    ),
    disabled: params.has(PARAMS.disabled),
    readOnly: params.has(PARAMS.readOnly),
    locale: optionOr(LOCALES, params.get(PARAMS.locale), DEFAULTS.locale),
    view: optionOr(PAGE_VIEWS, params.get(PARAMS.view), DEFAULTS.view),
  };
}

/** The current URL with every setting that is not its default in it. */
function urlWithSettings(settings: PlaygroundSettings): URL {
  const url = new URL(window.location.href);
  for (const key of TEXT_SETTINGS) {
    if (settings[key] === DEFAULTS[key]) {
      url.searchParams.delete(PARAMS[key]);
    } else {
      url.searchParams.set(PARAMS[key], settings[key]);
    }
  }
  for (const key of FLAG_SETTINGS) {
    if (settings[key]) {
      url.searchParams.set(PARAMS[key], "");
    } else {
      url.searchParams.delete(PARAMS[key]);
    }
  }
  return url;
}

interface SettingsContextValue {
  readonly settings: PlaygroundSettings;
  readonly change: (changes: Partial<PlaygroundSettings>) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/**
 * Holds the page controls' settings, starting from the URL and keeping it
 * current so a combination can be linked to.
 */
export function PlaygroundSettingsProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const [settings, setSettings] = useState(settingsFromUrl);
  const { colorScheme, direction, locale, floatingLabel } = settings;

  usePresetStyle(settings.preset);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("gridkit-light", colorScheme === "light");
    root.classList.toggle("gridkit-dark", colorScheme === "dark");
    root.classList.toggle(
      "gridkit-forms-floating-above",
      floatingLabel === "above",
    );
    root.dir = direction;
    root.lang = locale;
  }, [colorScheme, direction, locale, floatingLabel]);

  useEffect(() => {
    window.history.replaceState(null, "", urlWithSettings(settings));
  }, [settings]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      change: (changes) => {
        setSettings((current) => ({ ...current, ...changes }));
      },
    }),
    [settings],
  );

  return <SettingsContext value={value}>{children}</SettingsContext>;
}

/** The page controls' settings, and `change` to set some of them. */
export function usePlaygroundSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (value === null) {
    throw new Error(
      "usePlaygroundSettings needs a PlaygroundSettingsProvider above it.",
    );
  }
  return value;
}
