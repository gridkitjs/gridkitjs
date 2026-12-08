// Bundlers replace `process.env.NODE_ENV` with a string; without one, as in
// a browser loading the files unbundled, `process` does not exist.
declare const process: { readonly env: { readonly NODE_ENV?: string } };

function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

const warned = new Set<string>();

/** Warns once per page about `key`, in a development build only. */
export function warnOnce(key: string, message: string): void {
  if (warned.has(key) || !isDevelopment()) {
    return;
  }
  warned.add(key);
  console.warn(`@gridkitjs/forms: ${message}`);
}

/** This copy of the package, told apart from another by identity. */
const thisCopy = {};
let copyNoted = false;

/**
 * Notes this copy of the package on the page, the first time it draws,
 * and warns, in a development build only, when another copy noted itself
 * first: the two share no context, so an input of one sees no `Form`,
 * `Field` or `FormsProvider` of the other.
 */
export function noteCopy(): void {
  if (copyNoted) {
    return;
  }
  copyNoted = true;
  if (!isDevelopment()) {
    return;
  }
  const page = globalThis as Record<symbol, unknown>;
  const marker = Symbol.for("@gridkitjs/forms");
  const first = page[marker];
  if (first === undefined) {
    page[marker] = thisCopy;
  } else if (first !== thisCopy) {
    warnOnce(
      "second-copy",
      "a second copy of the package is loaded, and an input drawn by one copy does not see a Form, Field or FormsProvider of the other. Install one version, the one @gridkitjs/react and your app both resolve (npm ls @gridkitjs/forms lists them).",
    );
  }
}
