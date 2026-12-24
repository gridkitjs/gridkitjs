import type { Rectangle } from "./content";
import type { PdfFile } from "./file";
import {
  type ObjectId,
  pdfArray,
  pdfDictionary,
  type PdfEntries,
  pdfName,
  pdfNumber,
  pdfNumbers,
  pdfReference,
  type PdfValue,
  textString,
} from "./objects";

/** The standard structure types (ISO 32000-1 section 14.8.4) that are used. */
export type StructureType =
  | "Document"
  | "H1"
  | "P"
  | "Table"
  | "THead"
  | "TBody"
  | "TFoot"
  | "TR"
  | "TH"
  | "TD"
  | "Link"
  | "Figure";

/**
 * A part of a document as those who cannot see it are told about it: a
 * heading, a row, a cell.
 */
export interface StructureElement {
  readonly id: ObjectId;
  readonly type: StructureType;
}

/** What an element says of itself beside its type. */
export interface ElementProperties {
  /** What a `TH` is the heading of. */
  readonly scope?: "Column" | "Row" | undefined;
  /** How many columns a cell covers, 1 unless given. */
  readonly columnSpan?: number | undefined;
  /** What to read in the place of a `Figure`. */
  readonly alternative?: string | undefined;
  /** Where a `Figure` is on its page. */
  readonly box?: Rectangle | undefined;
}

/** The elements of a document, in the order they are read (14.7.2). */
export interface StructureTree {
  /** What all the others are in. */
  readonly root: StructureElement;
  /** Adds an element at the end of another that is not closed. */
  readonly add: (
    parent: StructureElement,
    type: StructureType,
    properties?: ElementProperties,
  ) => StructureElement;
  /**
   * Says that an element and all in it get nothing more after the page that is
   * being drawn. They are written with that page, so that only a few of a
   * large table's elements are kept.
   */
  readonly close: (element: StructureElement) => void;
}

/** A structure tree as its document fills and writes it. */
export interface StructureWriter {
  readonly tree: StructureTree;
  /**
   * Gives elements what is marked as theirs on a page, and returns the page's
   * key in the parent tree. The place of a mark in `marks` is its number.
   */
  readonly addMarks: (
    page: ObjectId,
    marks: readonly StructureElement[],
  ) => PdfValue;
  /** The same for an annotation, which belongs to one element. */
  readonly addAnnotation: (
    page: ObjectId,
    element: StructureElement,
    annotation: ObjectId,
  ) => PdfValue;
  /** Writes the elements that were closed. */
  readonly flush: () => void;
  /** Writes the rest, and returns the tree's root for the catalog. */
  readonly finish: () => ObjectId;
}

/** An element that is not written yet. */
interface OpenElement extends StructureElement {
  readonly parent: ObjectId;
  readonly properties: ElementProperties;
  /** Those of its children that are not written either. Most have none. */
  openChildren: Set<StructureElement> | undefined;
  /** Its children, marks and annotations, as the file has them. */
  readonly kids: PdfValue[];
  /** The page that its marks are on unless they name another. */
  page: ObjectId | undefined;
}

/** Entries in one node of the parent tree: a reader loads a node whole. */
const ENTRIES_PER_NODE = 500;

function attributesOf({
  scope,
  columnSpan = 1,
  box,
}: ElementProperties): PdfValue | undefined {
  if (box !== undefined) {
    const { x, y, width, height } = box;
    return pdfDictionary({
      O: pdfName("Layout"),
      BBox: pdfNumbers([x, y, x + width, y + height]),
    });
  }
  if (scope === undefined && columnSpan === 1) return undefined;
  return pdfDictionary({
    O: pdfName("Table"),
    Scope: scope && pdfName(scope),
    ColSpan: columnSpan === 1 ? undefined : pdfNumber(columnSpan),
  });
}

function elementDictionary({
  type,
  parent,
  properties,
  kids,
  page,
}: OpenElement): PdfValue {
  const { alternative } = properties;
  return pdfDictionary({
    S: pdfName(type),
    P: pdfReference(parent),
    Pg: page === undefined ? undefined : pdfReference(page),
    A: attributesOf(properties),
    Alt: alternative === undefined ? undefined : textString(alternative),
    K: kids.length > 1 ? pdfArray(kids) : kids[0],
  });
}

/**
 * The map from pages and annotations back to their elements (14.7.4.4): a
 * number tree, whose keys are given out in order.
 */
function createParentTree(file: PdfFile) {
  const nodes: ObjectId[] = [];
  let entries: PdfValue[] = [];
  let next = 0;

  const writeNode = () => {
    const id = file.allocate();
    nodes.push(id);
    file.add(
      id,
      pdfDictionary({
        Limits: pdfNumbers([next - entries.length, next - 1]),
        Nums: pdfArray(
          entries.flatMap((value, index) => [
            pdfNumber(next - entries.length + index),
            value,
          ]),
        ),
      }),
    );
    entries = [];
  };

  return {
    /** Adds an entry and returns its key. */
    add: (value: PdfValue): PdfValue => {
      const key = pdfNumber(next);
      entries.push(value);
      next += 1;
      if (entries.length === ENTRIES_PER_NODE) writeNode();
      return key;
    },
    finish: (): PdfEntries => {
      if (entries.length > 0) writeNode();
      const id = file.allocate();
      file.add(id, pdfDictionary({ Kids: pdfArray(nodes.map(pdfReference)) }));
      return {
        ParentTree: pdfReference(id),
        ParentTreeNextKey: pdfNumber(next),
      };
    },
  };
}

/** The structure of a document that has one (ISO 32000-1 section 14.7). */
export function createStructure(file: PdfFile): StructureWriter {
  const rootId = file.allocate();
  const parentTree = createParentTree(file);
  const open = new Map<ObjectId, OpenElement>();
  const closed = new Set<OpenElement>();

  const ownOf = ({ id, type }: StructureElement) => {
    const own = open.get(id);
    if (own === undefined) {
      throw new Error(`The ${type} element ${String(id)} is written already.`);
    }
    return own;
  };

  const create = (
    parent: ObjectId,
    type: StructureType,
    properties: ElementProperties = {},
  ): OpenElement => {
    const id = file.allocate();
    const element: OpenElement = {
      id,
      type,
      parent,
      properties,
      openChildren: undefined,
      kids: [],
      page: undefined,
    };
    open.set(id, element);
    return element;
  };

  const root = create(rootId, "Document");

  const close = ({ id }: StructureElement) => {
    const own = open.get(id);
    if (own === undefined || closed.has(own)) return;
    own.openChildren?.forEach(close);
    closed.add(own);
  };

  const flush = () => {
    for (const element of closed) {
      file.add(element.id, elementDictionary(element));
      open.delete(element.id);
      open.get(element.parent)?.openChildren?.delete(element);
    }
    closed.clear();
  };

  return {
    tree: {
      root,
      add: (parent, type, properties) => {
        const own = ownOf(parent);
        const element = create(own.id, type, properties);
        own.openChildren ??= new Set();
        own.openChildren.add(element);
        own.kids.push(pdfReference(element.id));
        return element;
      },
      close,
    },

    addMarks: (page, marks) => {
      marks.forEach((element, mark) => {
        const own = ownOf(element);
        const number = pdfNumber(mark);
        own.page ??= page;
        own.kids.push(
          own.page === page
            ? number
            : pdfDictionary({
                Type: pdfName("MCR"),
                Pg: pdfReference(page),
                MCID: number,
              }),
        );
      });
      const elements = file.allocate();
      file.add(elements, pdfArray(marks.map(({ id }) => pdfReference(id))));
      return parentTree.add(pdfReference(elements));
    },

    addAnnotation: (page, element, annotation) => {
      ownOf(element).kids.push(
        pdfDictionary({
          Type: pdfName("OBJR"),
          Pg: pdfReference(page),
          Obj: pdfReference(annotation),
        }),
      );
      return parentTree.add(pdfReference(element.id));
    },

    flush,

    finish: () => {
      close(root);
      flush();
      file.add(
        rootId,
        pdfDictionary({
          Type: pdfName("StructTreeRoot"),
          K: pdfReference(root.id),
          ...parentTree.finish(),
        }),
      );
      return rootId;
    },
  };
}

const NOTHING: StructureElement = { id: 0, type: "Document" };

/** The structure of a document that has none. */
export const NO_STRUCTURE: StructureTree = {
  root: NOTHING,
  add: () => NOTHING,
  close: () => undefined,
};
