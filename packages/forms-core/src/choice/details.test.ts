import { describe, expect, it } from "vitest";
import { createFieldController } from "../field/createFieldController";
import type { FieldChangeEvent } from "../field/events";
import { defaultFormsMessages } from "../messages/formsMessages";
import { parsed } from "../parse";
import {
  choiceDetails,
  singleChoiceDetails,
  type ChoiceDetails,
} from "./details";
import { sameKeys, toggleKey, type KeyList } from "./multi";
import type { ChoiceOption } from "./options";

const colours: ChoiceOption<string>[] = [
  { value: "red", label: "Red" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
];
const optionOf = (key: string): ChoiceOption<string> | null =>
  colours.find((option) => option.value === key) ?? null;

describe("choiceDetails", () => {
  it("gives full options, and what was added and removed, in value order", () => {
    expect(
      choiceDetails(["blue", "red"], ["red", "green"], optionOf, ""),
    ).toEqual({
      options: [colours[2], colours[0]],
      previousOptions: [colours[0], colours[1]],
      added: [colours[2]],
      removed: [colours[1]],
      unknownKeys: [],
      query: "",
    });
  });

  it("stands in for keys whose option is not known", () => {
    const details = choiceDetails(["red", "gone"], null, optionOf, "re");
    expect(details.options).toEqual([
      colours[0],
      { value: "gone", label: "gone" },
    ]);
    expect(details.added).toHaveLength(2);
    expect(details.unknownKeys).toEqual(["gone"]);
    expect(details.query).toBe("re");
  });

  it("adds the option itself with one value", () => {
    expect(singleChoiceDetails("green", null, optionOf, "")).toMatchObject({
      option: colours[1],
      previousOption: null,
      added: [colours[1]],
      removed: [],
    });
    expect(singleChoiceDetails(null, "red", optionOf, "")).toMatchObject({
      option: null,
      previousOption: colours[0],
      options: [],
      removed: [colours[0]],
    });
  });
});

describe("a change event from a multi-value toggle", () => {
  it("carries the options added by the tick", () => {
    type Details = ChoiceDetails<ChoiceOption<string>>;
    const changes: FieldChangeEvent<readonly string[], Details, null>[] = [];
    const field = createFieldController<readonly string[], Details, null>({
      defaultValue: ["red"],
      defaultParse: () => parsed(null),
      defaultFormat: (value) => (value ?? []).join(", "),
      equals: sameKeys,
      details: (current, previous) =>
        choiceDetails(current.value, previous.value, optionOf, ""),
      messages: defaultFormsMessages,
      onChange: (event) => {
        changes.push(event);
      },
    });
    const ticked: KeyList<string> = toggleKey(field.getState().value, "blue");
    field.change(ticked, { source: "picker", nativeEvent: null, input: null });
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({
      value: ["red", "blue"],
      previousValue: ["red"],
      source: "picker",
      options: [colours[0], colours[2]],
      previousOptions: [colours[0]],
      added: [colours[2]],
      removed: [],
    });
  });
});
