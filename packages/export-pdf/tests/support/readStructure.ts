/**
 * Reads what a file says it is made of: the elements of its structure with
 * qpdf, which gives any object, and the text marked as theirs with pdf.js.
 */
import { type MarkedPage, readMarkedText, readObjects } from "./readPdf";

/** An element of the structure, with what is in it. */
export interface ElementRead {
  readonly type: string;
  /** Such as `Scope` and `ColSpan`, where the file has them. */
  readonly attributes: Readonly<Record<string, unknown>>;
  readonly alt: string | undefined;
  /** Its own text on each page that has some, without its children's. */
  readonly texts: readonly string[];
  /** The addresses of the links that are its own. */
  readonly links: readonly string[];
  readonly children: readonly ElementRead[];
}

export interface StructureRead {
  readonly root: ElementRead;
  /** The texts of each page that are no part of the document. */
  readonly artifacts: readonly (readonly string[])[];
}

type Dictionary = Readonly<Record<string, unknown>>;

const asArray = (value: unknown): readonly unknown[] => {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
};

const isReference = (value: unknown): value is string =>
  typeof value === "string" && /^\d+ \d+ R$/.test(value);

/** qpdf puts `u:` before a text. */
const textOf = (value: unknown) =>
  typeof value === "string" ? value.replace(/^u:/, "") : undefined;

const nameOf = (value: unknown) =>
  typeof value === "string" ? value.replace(/^\//, "") : value;

/**
 * The structure of a file. Fails if an element and what is in it do not name
 * each other, or if a page has text that is neither an element's nor left out.
 */
export async function readStructure(bytes: Uint8Array): Promise<StructureRead> {
  const { trailer, objectOf } = await readObjects(bytes);
  const pages = await readMarkedText(bytes);
  const dictionaryOf = (value: unknown) =>
    (isReference(value) ? objectOf(value) : (value ?? {})) as Dictionary;

  const catalog = dictionaryOf(trailer["/Root"]);
  const treeRoot = dictionaryOf(catalog["/StructTreeRoot"]);
  const isMarked = dictionaryOf(catalog["/MarkInfo"])["/Marked"];
  if (isMarked !== true) throw new Error("The file is not marked as tagged.");

  const pageReferences = asArray(
    dictionaryOf(catalog["/Pages"])["/Kids"],
  ) as readonly string[];
  const pageAt = (reference: string): MarkedPage => {
    const page = pages[pageReferences.indexOf(reference)];
    if (page === undefined) throw new Error(`No page is ${reference}.`);
    return page;
  };

  /** What the parent tree should say, from what the elements do. */
  const owners = new Map<string, string>();
  const own = (key: string, element: string) => {
    if (owners.has(key)) throw new Error(`Two elements have ${key}.`);
    owners.set(key, element);
  };

  const readElement = (reference: string, parent: string): ElementRead => {
    const element = dictionaryOf(reference);
    if (element["/P"] !== parent) {
      throw new Error(`${reference} is not in the element that has it.`);
    }
    const texts: string[] = [];
    const links: string[] = [];
    const children: ElementRead[] = [];
    for (const kid of asArray(element["/K"])) {
      if (isReference(kid)) {
        children.push(readElement(kid, reference));
        continue;
      }
      const item: Dictionary =
        typeof kid === "number" ? { "/MCID": kid } : (kid as Dictionary);
      if (item["/Type"] === "/OBJR") {
        const annotation = dictionaryOf(item["/Obj"]);
        own(`annotation ${String(annotation["/StructParent"])}`, reference);
        const address = dictionaryOf(annotation["/A"])["/URI"];
        links.push(textOf(address) ?? "");
        continue;
      }
      const page = (item["/Pg"] ?? element["/Pg"]) as string;
      const mark = item["/MCID"] as number;
      own(`${page} ${String(mark)}`, reference);
      texts.push(pageAt(page).marks.get(mark) ?? "");
    }
    const attributes = Object.entries(dictionaryOf(element["/A"])).map(
      ([key, value]) => [nameOf(key), nameOf(value)] as const,
    );
    return {
      type: String(nameOf(element["/S"])),
      attributes: Object.fromEntries(attributes) as Dictionary,
      alt: textOf(element["/Alt"]),
      texts,
      links,
      children,
    };
  };

  const rootReference = asArray(catalog["/StructTreeRoot"])[0] as string;
  const [top] = asArray(treeRoot["/K"]) as readonly string[];
  if (top === undefined) throw new Error("The file has an empty structure.");
  const root = readElement(top, rootReference);

  const parents = new Map<number, unknown>();
  for (const kid of asArray(dictionaryOf(treeRoot["/ParentTree"])["/Kids"])) {
    const node = dictionaryOf(kid);
    const numbers = asArray(node["/Nums"]);
    const [least, most] = asArray(node["/Limits"]) as readonly number[];
    for (let index = 0; index < numbers.length; index += 2) {
      const key = numbers[index] as number;
      if (!(key >= (least ?? NaN) && key <= (most ?? NaN))) {
        throw new Error(`The parent tree has ${String(key)} in a wrong node.`);
      }
      parents.set(key, numbers[index + 1]);
    }
  }

  const listed = new Map<string, unknown>();
  for (const reference of pageReferences) {
    const page = dictionaryOf(reference);
    const key = page["/StructParents"] as number;
    const marks = parents.get(key) as string;
    asArray(objectOf(marks)).forEach((element, mark) => {
      listed.set(`${reference} ${String(mark)}`, element);
    });
    for (const annotation of asArray(page["/Annots"])) {
      const parent = dictionaryOf(annotation)["/StructParent"] as number;
      listed.set(`annotation ${String(parent)}`, parents.get(parent));
    }
    const { marks: found, unmarked } = pageAt(reference);
    if (unmarked.length > 0) {
      throw new Error(`Text that is not marked: ${unmarked.join(", ")}`);
    }
    for (const mark of found.keys()) {
      if (!owners.has(`${reference} ${String(mark)}`)) {
        throw new Error(`No element has mark ${String(mark)}.`);
      }
    }
  }
  const pairs = (map: ReadonlyMap<string, unknown>) =>
    JSON.stringify([...map].sort(([a], [b]) => (a < b ? -1 : 1)));
  if (pairs(listed) !== pairs(owners)) {
    throw new Error("The parent tree is not what the elements say.");
  }
  return { root, artifacts: pages.map(({ artifacts }) => artifacts) };
}

/** Every element of a type, in the order they are read. */
export function elementsOf(
  element: ElementRead,
  type: string,
): readonly ElementRead[] {
  const own = element.type === type ? [element] : [];
  return [
    ...own,
    ...element.children.flatMap((child) => elementsOf(child, type)),
  ];
}

/** What an element reads as, with what is in it. */
export function readAloud({ texts, alt, children }: ElementRead): string {
  return [...texts, alt ?? "", ...children.map(readAloud)]
    .filter((text) => text !== "")
    .join(" ");
}
