import { describe, expect, test } from "vitest";

import {
  type DocumentInformation,
  informationDictionary,
  xmpPacket,
} from "./information";
import { textString } from "./objects";

const MINIMAL: DocumentInformation = {
  title: "Orders",
  language: "en",
  creationDate: new Date("2026-03-04T05:06:07Z"),
};

const FULL: DocumentInformation = {
  ...MINIMAL,
  title: "Нарачки <2026> & co",
  author: "Ana",
  subject: "March",
  keywords: ["orders", "R&D"],
};

describe("informationDictionary", () => {
  test("leaves out what it was not given", () => {
    expect(informationDictionary({ ...MINIMAL, keywords: [] })).toBe(
      `<</Title ${textString("Orders")} /Producer ${textString("GridKit")} ` +
        "/CreationDate (D:20260304050607Z) /ModDate (D:20260304050607Z)>>",
    );
  });

  test("joins the keywords", () => {
    expect(informationDictionary(FULL)).toContain(
      `/Keywords ${textString("orders, R&D")}`,
    );
  });
});

describe("xmpPacket", () => {
  test("carries every fact, escaped for XML", () => {
    const packet = xmpPacket(FULL);

    for (const expected of [
      '<rdf:li xml:lang="x-default">Нарачки &lt;2026&gt; &amp; co</rdf:li>',
      "<dc:creator><rdf:Seq><rdf:li>Ana</rdf:li></rdf:Seq></dc:creator>",
      '<dc:description><rdf:Alt><rdf:li xml:lang="x-default">March</rdf:li>',
      "<rdf:li>orders</rdf:li><rdf:li>R&amp;D</rdf:li>",
      "<rdf:li>en</rdf:li>",
      "<pdf:Keywords>orders, R&amp;D</pdf:Keywords>",
      "<pdf:Producer>GridKit</pdf:Producer>",
      "<xmp:CreateDate>2026-03-04T05:06:07Z</xmp:CreateDate>",
      "<xmp:ModifyDate>2026-03-04T05:06:07Z</xmp:ModifyDate>",
    ]) {
      expect(packet).toContain(expected);
    }
  });

  test("leaves out what it was not given", () => {
    const packet = xmpPacket(MINIMAL);

    expect(packet).not.toMatch(/dc:creator|dc:description|dc:subject|Keywords/);
  });

  test("drops characters XML cannot hold", () => {
    expect(xmpPacket({ ...MINIMAL, title: "a\u0000b\ud800" })).toContain(
      ">ab\ufffd</rdf:li>",
    );
  });
});
