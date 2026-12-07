import type { Locator } from "@playwright/test";

/** A grid palette class, which pins a colour scheme on everything inside it. */
export type PaletteClass = "gridkit-light" | "gridkit-dark";

/**
 * Whether `target`'s background colour is `token` as `palette` draws it,
 * resolved by a probe inside an element carrying that class, since the
 * live tokens are the page's own until a palette class pins them. Checks
 * first that the two palettes draw `token` differently, so a match tells
 * them apart.
 */
export function backgroundIn(
  target: Locator,
  token: string,
  palette: PaletteClass,
): Promise<boolean> {
  return target.evaluate(
    (element, { token, palette }) => {
      const probeIn = (className: string): string => {
        const scope = document.createElement("div");
        scope.className = className;
        const probe = document.createElement("span");
        probe.style.backgroundColor = `var(${token})`;
        scope.append(probe);
        document.body.append(scope);
        const colour = getComputedStyle(probe).backgroundColor;
        scope.remove();
        return colour;
      };
      const other =
        palette === "gridkit-dark" ? "gridkit-light" : "gridkit-dark";
      const wanted = probeIn(palette);
      if (wanted === probeIn(other)) {
        throw new Error(`Both palettes draw ${token} as ${wanted}.`);
      }
      return getComputedStyle(element).backgroundColor === wanted;
    },
    { token, palette },
  );
}
