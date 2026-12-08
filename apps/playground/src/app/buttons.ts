const BASE =
  "rounded border bg-gridkit-surface px-3 py-1.5 text-sm text-gridkit-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gridkit-focus-ring disabled:cursor-not-allowed disabled:opacity-60";

/**
 * The page's buttons, in the theme's tokens so they follow the preset and
 * colour scheme. The text stays in the body colour: the default palette's
 * accent and error colours fall short of 4.5:1 against white for text this
 * size, so they mark the border only.
 */
export const BUTTON = {
  primary: `${BASE} border-2 border-gridkit-accent font-semibold hover:bg-gridkit-surface-muted`,
  secondary: `${BASE} border-gridkit-line hover:border-gridkit-hover-line`,
  danger: `${BASE} border-2 border-gridkit-error font-semibold hover:bg-gridkit-surface-muted`,
} as const;
