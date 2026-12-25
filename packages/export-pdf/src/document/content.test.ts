import { describe, expect, test } from "vitest";

import {
  createPageContent,
  type PageContent,
  type PageFont,
  type RgbColor,
} from "./content";
import { byteString } from "./objects";
import type { StructureElement } from "./structure";

const BLACK: RgbColor = [0, 0, 0];
const RED: RgbColor = [1, 0, 0];
const REGULAR: PageFont = { id: 1, resourceName: "F1" };
const BOLD: PageFont = { id: 2, resourceName: "F2" };

function operatorsOf(draw: (content: PageContent) => void): string[] {
  const content = createPageContent();
  draw(content);
  return String.fromCharCode(...content.finish().data).split("\n");
}

const run = (text: string, x: number, y: number) => ({
  font: REGULAR,
  size: 9,
  color: BLACK,
  x,
  y,
  text: byteString(text),
});

describe("imitated faces", () => {
  const regular = { bold: false, italic: false };

  test("bold is an outline of the text's own colour", () => {
    expect(
      operatorsOf((content) => {
        const bold = { ...regular, bold: true };
        content.showText({ ...run("a", 1, 2), color: RED, imitate: bold });
        content.showText({ ...run("b", 1, 2), color: RED, imitate: bold });
        content.showText({ ...run("c", 1, 2), color: RED, imitate: regular });
      }),
    ).toEqual([
      "BT",
      "1 2 Td",
      "1 0 0 rg",
      "2 Tr",
      "1 0 0 RG",
      "0.27 w",
      "/F1 9 Tf",
      "(a) Tj",
      "0 0 Td",
      "(b) Tj",
      "0 0 Td",
      "0 Tr",
      "(c) Tj",
      "ET",
    ]);
  });

  test("italic leans, and the line after it does not", () => {
    expect(
      operatorsOf((content) => {
        const italic = { ...regular, italic: true };
        content.showText(run("a", 1, 2));
        content.showText({ ...run("b", 1, 20), imitate: italic });
        content.showText({ ...run("c", 1, 40), imitate: italic });
        content.showText(run("d", 1, 60));
        content.showText(run("e", 1, 80));
      }),
    ).toEqual([
      "BT",
      "1 2 Td",
      "/F1 9 Tf",
      "(a) Tj",
      "1 0 0.2126 1 1 20 Tm",
      "(b) Tj",
      "1 0 0.2126 1 1 40 Tm",
      "(c) Tj",
      "1 0 0 1 1 60 Tm",
      "(d) Tj",
      "0 20 Td",
      "(e) Tj",
      "ET",
    ]);
  });
});

describe("shapes", () => {
  test("sets a colour or line width only when it changes", () => {
    const box = { x: 1, y: 2, width: 3, height: 4 };
    const line = {
      from: [0, 0],
      to: [9.999, 0],
      width: 0.5,
      color: RED,
    } as const;

    expect(
      operatorsOf((content) => {
        content.fillRectangle(box, BLACK);
        content.fillRectangle(box, RED);
        content.fillRectangle(box, RED);
        content.strokeLine(line);
        content.strokeLine(line);
      }),
    ).toEqual([
      "1 2 3 4 re f",
      "1 0 0 rg",
      "1 2 3 4 re f",
      "1 2 3 4 re f",
      "1 0 0 RG",
      "0.5 w",
      "0 0 m 10 0 l S",
      "0 0 m 10 0 l S",
    ]);
  });

  test("keeps every 8-bit colour level apart", () => {
    const levels = Array.from({ length: 256 }, (_, level) => level);
    const written = levels.map((level) => {
      const [operator] = operatorsOf((content) => {
        content.fillRectangle({ x: 0, y: 0, width: 1, height: 1 }, [
          level / 255,
          1,
          1,
        ]);
      });
      return Math.round(Number.parseFloat(operator ?? "") * 255);
    });

    expect(written).toEqual(levels);
  });
});

describe("text", () => {
  test("shares one text object, its moves relative and its font set once", () => {
    expect(
      operatorsOf((content) => {
        content.showText(run("a", 10, 700));
        content.showText(run("b", 60, 700));
        content.showText({ ...run("c", 10, 688), font: BOLD, color: RED });
      }),
    ).toEqual([
      "BT",
      "10 700 Td",
      "/F1 9 Tf",
      "(a) Tj",
      "50 0 Td",
      "(b) Tj",
      "-50 -12 Td",
      "1 0 0 rg",
      "/F2 9 Tf",
      "(c) Tj",
      "ET",
    ]);
  });

  test("does not let rounding add up", () => {
    const steps = 3000;
    const moves = operatorsOf((content) => {
      for (let step = 1; step <= steps; step += 1) {
        content.showText(run("x", step / 3, 0));
      }
    })
      .filter((operator) => operator.endsWith(" Td"))
      .map((operator) => Number.parseFloat(operator));

    const end = moves.reduce((sum, move) => sum + move, 0);
    expect(end).toBeCloseTo(steps / 3, 6);
  });

  test("a shape between two texts closes the text object", () => {
    expect(
      operatorsOf((content) => {
        content.showText(run("a", 10, 20));
        content.fillRectangle({ x: 0, y: 0, width: 5, height: 5 }, BLACK);
        content.showText(run("b", 10, 20));
      }),
    ).toEqual([
      "BT",
      "10 20 Td",
      "/F1 9 Tf",
      "(a) Tj",
      "ET",
      "0 0 5 5 re f",
      "BT",
      "10 20 Td",
      "(b) Tj",
      "ET",
    ]);
  });

  test("lists the fonts it drew with", () => {
    const content = createPageContent();
    content.showText(run("a", 0, 0));
    content.showText(run("b", 0, 0));

    expect([...content.finish().fonts]).toEqual([REGULAR]);
  });
});

describe("mark", () => {
  const CELL: StructureElement = { id: 7, type: "TD" };
  const ofCell = { kind: "element", element: CELL } as const;
  const LAYOUT = { kind: "artifact", type: "Layout" } as const;
  const box = { x: 0, y: 0, width: 5, height: 5 };
  const START = "/TD <</MCID 0>> BDC";

  test("goes around all that is drawn in it", () => {
    expect(
      operatorsOf((content) => {
        content.mark(ofCell, () => {
          content.showText(run("a", 1, 1));
          content.showText(run("b", 1, 1));
        });
        content.mark(LAYOUT, () => {
          content.fillRectangle(box, BLACK);
        });
      }),
    ).toEqual([
      ...["BT", START, "1 1 Td", "/F1 9 Tf", "(a) Tj", "0 0 Td", "(b) Tj"],
      ...["EMC", "ET"],
      ...["/Artifact <</Type /Layout>> BDC", "0 0 5 5 re f", "EMC"],
    ]);
  });

  test("ends and starts again where a text object does", () => {
    const content = createPageContent();
    content.mark(ofCell, () => {
      content.fillRectangle(box, BLACK);
      content.showText(run("a", 1, 1));
      content.fillRectangle(box, BLACK);
    });
    const { data, marks } = content.finish();

    expect(String.fromCharCode(...data).split("\n")).toEqual([
      ...[START, "0 0 5 5 re f", "EMC"],
      ...["BT", "/TD <</MCID 1>> BDC", "1 1 Td", "/F1 9 Tf", "(a) Tj"],
      ...["EMC", "ET"],
      ...["/TD <</MCID 2>> BDC", "0 0 5 5 re f", "EMC"],
    ]);
    expect(marks).toEqual([CELL, CELL, CELL]);
  });

  test("is not there when nothing is drawn", () => {
    const content = createPageContent();
    content.mark(ofCell, () => undefined);

    expect(content.finish()).toMatchObject({ data: { length: 0 }, marks: [] });
  });

  test("is not there in a document without a structure", () => {
    const content = createPageContent(false);
    content.mark(ofCell, () => {
      content.fillRectangle(box, BLACK);
    });
    const { data, marks } = content.finish();

    expect(String.fromCharCode(...data)).toBe("0 0 5 5 re f");
    expect(marks).toEqual([]);
  });

  test("cannot be in another", () => {
    const content = createPageContent();

    expect(() => {
      content.mark(ofCell, () => {
        content.mark(LAYOUT, () => undefined);
      });
    }).toThrow("A mark cannot be within another.");
  });
});

describe("clip", () => {
  test("restores the state it was entered with", () => {
    const box = { x: 0, y: 0, width: 5, height: 5 };
    expect(
      operatorsOf((content) => {
        content.clip(box, () => {
          content.fillRectangle(box, RED);
          content.showText(run("a", 1, 1));
        });
        content.fillRectangle(box, BLACK);
        content.fillRectangle(box, RED);
      }),
    ).toEqual([
      "q",
      "0 0 5 5 re W n",
      "1 0 0 rg",
      "0 0 5 5 re f",
      "BT",
      "1 1 Td",
      "0 0 0 rg",
      "/F1 9 Tf",
      "(a) Tj",
      "ET",
      "Q",
      "0 0 5 5 re f",
      "1 0 0 rg",
      "0 0 5 5 re f",
    ]);
  });
});
