import { useEffect, useState } from "react";
import { COLOR_SCHEMES, type ColorScheme } from "../forms/settings";
import {
  DEFAULT_PRESET,
  PRESET_PARAM,
  presetOrDefault,
  usePresetStyle,
} from "../presets";

export type AppLocale = "en-US" | "de-DE";

export const APP_LOCALES: readonly AppLocale[] = ["en-US", "de-DE"];

/** What the header sets, kept in the URL under the forms page's names, so a reload or a link keeps it. */
export interface AppSettings {
  readonly locale: AppLocale;
  readonly colorScheme: ColorScheme;
  readonly preset: string;
}

const DEFAULTS: AppSettings = {
  locale: "en-US",
  colorScheme: "system",
  preset: DEFAULT_PRESET,
};

const PARAMS: Readonly<Record<keyof AppSettings, string>> = {
  locale: "locale",
  colorScheme: "scheme",
  preset: PRESET_PARAM,
};

function settingsFromUrl(): AppSettings {
  const params = new URLSearchParams(window.location.search);
  const locale = params.get(PARAMS.locale);
  const scheme = params.get(PARAMS.colorScheme);
  return {
    locale: APP_LOCALES.find((option) => option === locale) ?? DEFAULTS.locale,
    colorScheme:
      COLOR_SCHEMES.find((option) => option.value === scheme)?.value ??
      DEFAULTS.colorScheme,
    preset: presetOrDefault(params.get(PARAMS.preset)),
  };
}

/** The current URL with every setting that is not its default in it. */
function urlWithSettings(settings: AppSettings): URL {
  const url = new URL(window.location.href);
  for (const key of Object.keys(PARAMS) as (keyof AppSettings)[]) {
    if (settings[key] === DEFAULTS[key]) {
      url.searchParams.delete(PARAMS[key]);
    } else {
      url.searchParams.set(PARAMS[key], settings[key]);
    }
  }
  return url;
}

/**
 * The page's language, colour scheme and theme preset, starting from the
 * URL and keeping it current. Applies the scheme and the language to the
 * document, and loads the preset after the theme's stylesheets.
 */
export function useAppSettings() {
  const [settings, setSettings] = useState(settingsFromUrl);
  const { locale, colorScheme, preset } = settings;
  usePresetStyle(preset);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("gridkit-light", colorScheme === "light");
    root.classList.toggle("gridkit-dark", colorScheme === "dark");
    root.lang = locale;
  }, [colorScheme, locale]);

  useEffect(() => {
    window.history.replaceState(null, "", urlWithSettings(settings));
  }, [settings]);

  const change = (changes: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...changes }));
  };
  return [settings, change] as const;
}
