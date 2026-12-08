import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "tsup";

/**
 * Every module `src/index.ts` exports a value from, as a source path. Built
 * as entries of their own, they split the bundle by component, so an app
 * that loads one input lazily (the grid's date inputs, with their calendar)
 * leaves its code out of the chunks every other input needs.
 */
function componentEntries(): string[] {
  const index = readFileSync("src/index.ts", "utf8");
  const modules = new Set<string>();
  for (const match of index.matchAll(
    /^export (type )?\{[^}]*\} from "\.\/([^"]+)";/gm,
  )) {
    const [, typeOnly, path] = match;
    if (typeOnly === undefined && path !== undefined) {
      modules.add(path);
    }
  }
  return [...modules].map(
    (path) =>
      [`src/${path}.tsx`, `src/${path}.ts`].find((file) => existsSync(file)) ??
      `src/${path}`,
  );
}

export default defineConfig({
  entry: ["src/index.ts", "src/renderer.ts", ...componentEntries()],
  format: ["esm"],
  dts: { entry: ["src/index.ts", "src/renderer.ts"] },
  sourcemap: true,
  clean: true,
  external: ["react", "react-dom"],
  // Marks every entry as client code, so it can be imported from a
  // Next.js App Router server component tree without a wrapper.
  banner: { js: '"use client";' },
});
