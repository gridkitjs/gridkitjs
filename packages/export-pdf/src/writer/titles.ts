import type { ExportWriteContext, FormatLocale } from "@gridkitjs/core";

/** A text, or a function asked for it in each export. */
export type TextOption = string | ((context: ExportWriteContext) => string);

/** What stands above the table on the first page, `""` for what does not. */
export interface Titles {
  readonly title: string;
  readonly subtitle: string;
  readonly timestamp: string;
}

function textOf(
  option: TextOption | undefined,
  context: ExportWriteContext,
): string | undefined {
  return typeof option === "function" ? option(context) : option;
}

/** A time as a print of the grid writes it. */
function timestampText(date: Date, locale: FormatLocale): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function titlesOf(
  {
    title,
    subtitle,
    timestamp = false,
  }: {
    readonly title?: TextOption | undefined;
    readonly subtitle?: TextOption | undefined;
    readonly timestamp?: boolean | Date | undefined;
  },
  context: ExportWriteContext,
  creationDate: Date,
): Titles {
  const date = timestamp === true ? creationDate : timestamp;
  return {
    title: textOf(title, context) ?? context.label ?? "",
    subtitle: textOf(subtitle, context) ?? "",
    timestamp: date === false ? "" : timestampText(date, context.locale),
  };
}
