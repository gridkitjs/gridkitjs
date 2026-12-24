import { describe, expect, test } from "vitest";

import { type Alignments, fitImage, placeImage } from "./image";

const ROOM = { x: 100, top: 50, width: 80, height: 40 };

const at = (
  alignment: Alignments["alignment"],
  verticalAlignment: Alignments["verticalAlignment"],
) => ({ alignment, verticalAlignment });

/** Where an image of so many pixels is drawn. */
const drawn = (
  asked: { readonly width?: number; readonly height: number },
  pixels: readonly [width: number, height: number],
  alignments = at("left", "top"),
) => {
  const { width } = asked;
  const box = { image: 3, width, height: asked.height, alt: "" };
  const [across, down] = pixels;
  return fitImage(placeImage(box, ROOM, alignments), {
    width: across,
    height: down,
  });
};

describe("an image in its room", () => {
  test("is as high as it is asked to be, at any number of pixels", () => {
    const wanted = { x: 100, top: 50, width: 60, height: 30 };
    expect(drawn({ height: 30 }, [2000, 1000])).toEqual(wanted);
    expect(drawn({ height: 30 }, [2, 1])).toEqual(wanted);
  });

  test("is lower when it is too wide", () => {
    expect(drawn({ height: 30 }, [400, 100])).toMatchObject({
      width: 80,
      height: 20,
    });
    expect(drawn({ height: 30, width: 40 }, [400, 100])).toMatchObject({
      width: 40,
      height: 10,
    });
  });

  test("is no larger than the room", () => {
    expect(drawn({ height: 500, width: 500 }, [100, 100])).toEqual({
      x: 100,
      top: 50,
      width: 40,
      height: 40,
    });
  });

  test("is aligned as a text is", () => {
    const asked = { height: 20, width: 40 };
    const square = [10, 10] as const;
    expect(drawn(asked, square, at("center", "middle"))).toMatchObject({
      x: 130,
      top: 60,
    });
    expect(drawn(asked, square, at("right", "bottom"))).toMatchObject({
      x: 160,
      top: 70,
    });
  });
});
