import {
  dateString,
  pdfDictionary,
  type PdfValue,
  textString,
} from "./objects";

/** What a file says about itself. */
export interface DocumentInformation {
  readonly title: string;
  readonly author?: string | undefined;
  readonly subject?: string | undefined;
  readonly keywords?: readonly string[] | undefined;
  /** The language of the text, as a BCP 47 tag: `"mk"`, `"en-GB"`. */
  readonly language: string;
  readonly creationDate: Date;
}

/** Named without a version, so a release does not change what is written. */
const PRODUCER = "GridKit";

function joinedKeywords(keywords: readonly string[] | undefined) {
  return keywords === undefined || keywords.length === 0
    ? undefined
    : keywords.join(", ");
}

/** The document information dictionary, ISO 32000-1 section 14.3.3. */
export function informationDictionary(
  information: DocumentInformation,
): PdfValue {
  const { title, author, subject, creationDate } = information;
  const keywords = joinedKeywords(information.keywords);
  const text = (value: string | undefined) =>
    value === undefined ? undefined : textString(value);
  return pdfDictionary({
    Title: text(title),
    Author: text(author),
    Subject: text(subject),
    Keywords: text(keywords),
    Producer: text(PRODUCER),
    CreationDate: dateString(creationDate),
    ModDate: dateString(creationDate),
  });
}

/** What XML 1.0 has no way to hold, not even escaped. */
const ILLEGAL_IN_XML =
  /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

function escapeXml(text: string): string {
  return text
    .toWellFormed()
    .replace(ILLEGAL_IN_XML, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function element(name: string, text: string | undefined): string {
  return text === undefined ? "" : `<${name}>${escapeXml(text)}</${name}>\n`;
}

/** A Dublin Core property, whose value is always a list of some kind. */
function listElement(
  name: string,
  list: "Alt" | "Bag" | "Seq",
  items: readonly string[] | undefined,
): string {
  if (items === undefined || items.length === 0) return "";
  // An `Alt` holds one text per language; `x-default` is the one to show.
  const attribute = list === "Alt" ? ' xml:lang="x-default"' : "";
  const written = items
    .map((item) => `<rdf:li${attribute}>${escapeXml(item)}</rdf:li>`)
    .join("");
  return `<${name}><rdf:${list}>${written}</rdf:${list}></${name}>\n`;
}

const only = (text: string | undefined) =>
  text === undefined ? undefined : [text];

/**
 * The same facts as an XMP packet, which document managers and accessibility
 * checkers read in place of the dictionary. The packet's id is a constant of
 * the XMP specification.
 */
export function xmpPacket(information: DocumentInformation): string {
  const { title, author, subject, keywords, language, creationDate } =
    information;
  const date = `${creationDate.toISOString().slice(0, 19)}Z`;
  return (
    `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n` +
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">\n' +
    '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n' +
    '<rdf:Description rdf:about=""' +
    ' xmlns:dc="http://purl.org/dc/elements/1.1/"' +
    ' xmlns:pdf="http://ns.adobe.com/pdf/1.3/"' +
    ' xmlns:xmp="http://ns.adobe.com/xap/1.0/">\n' +
    element("dc:format", "application/pdf") +
    listElement("dc:title", "Alt", [title]) +
    listElement("dc:creator", "Seq", only(author)) +
    listElement("dc:description", "Alt", only(subject)) +
    listElement("dc:subject", "Bag", keywords) +
    listElement("dc:language", "Bag", [language]) +
    element("pdf:Keywords", joinedKeywords(keywords)) +
    element("pdf:Producer", PRODUCER) +
    element("xmp:CreateDate", date) +
    element("xmp:ModifyDate", date) +
    "</rdf:Description>\n</rdf:RDF>\n</x:xmpmeta>\n" +
    '<?xpacket end="r"?>'
  );
}
