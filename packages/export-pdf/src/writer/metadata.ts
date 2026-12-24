import type { ExportWriteContext } from "@gridkitjs/core";

import type { DocumentInformation } from "../document/information";
import { readDate, refuse } from "./optionValues";

/** What the file says about itself. */
export interface PdfMetadata {
  /**
   * The document's title, which a reader shows as its name. Defaults to the
   * title on the first page, then the grid's `label`, then the export's
   * `fileName`.
   */
  readonly title?: string | undefined;
  readonly author?: string | undefined;
  readonly subject?: string | undefined;
  readonly keywords?: readonly string[] | undefined;
  /**
   * The language of the text, such as `"mk"` or `"en-GB"`, which a screen
   * reader reads it in. Defaults to the grid's first `locale`.
   */
  readonly language?: string | undefined;
  /** When the document was made. Defaults to the time of the export. */
  readonly creationDate?: Date | undefined;
}

/** What a document without any other name is called. */
const DEFAULT_TITLE = "Export";

/** Checks what can be wrong with the document's properties. */
export function checkMetadata({ language, creationDate }: PdfMetadata): void {
  if (creationDate) readDate(creationDate, "metadata.creationDate");
  if (language === undefined) return;
  try {
    Intl.getCanonicalLocales(language);
  } catch {
    refuse(
      language,
      "metadata.language",
      'which is not a language tag, such as "mk" or "en-GB".',
    );
  }
}

/** The grid's first language, else the runtime's. */
function languageOf({ locale }: ExportWriteContext): string {
  const first = typeof locale === "string" ? locale : locale?.[0];
  return first ?? new Intl.DateTimeFormat().resolvedOptions().locale;
}

/** The properties of one document, under the title it is drawn with. */
export function informationOf(
  metadata: PdfMetadata,
  drawnTitle: string,
  context: ExportWriteContext,
  creationDate: Date,
): DocumentInformation {
  const { label, options } = context;
  const { fileName } = options;
  const names = [
    metadata.title,
    drawnTitle,
    label,
    typeof fileName === "string" ? fileName : undefined,
  ];
  return {
    ...metadata,
    title:
      names.find((name) => name !== undefined && name !== "") ?? DEFAULT_TITLE,
    language: metadata.language ?? languageOf(context),
    creationDate,
  };
}
