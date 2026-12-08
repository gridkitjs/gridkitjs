import { describe, expect, test } from "vitest";

import type { FieldMessage } from "../messages/fieldMessage";
import { fieldReducer, type FieldAction } from "./fieldReducer";
import {
  createFieldState,
  type FieldDraft,
  type FieldPhase,
  type FieldState,
  type ShowMessages,
} from "./state";

const PHASES = {
  idle: { kind: "idle" },
  editing: { kind: "editing", initialValue: "start", committedValue: "last" },
  checking: {
    kind: "checking",
    initialValue: "start",
    committedValue: "last",
    trigger: "enter",
    attempt: 1,
    leaving: false,
  },
  leaving: { kind: "leaving", initialValue: "start", committedValue: "last" },
} satisfies Record<FieldPhase<string>["kind"], FieldPhase<string>>;

type PhaseKind = keyof typeof PHASES;

const refusal: FieldMessage = {
  severity: "error",
  text: "Taken",
  code: "refused",
  source: "commit",
};

const typed: FieldDraft<string> = {
  kind: "text",
  text: "now",
  reading: { kind: "value", value: "now" },
};

const garbled: FieldDraft<string> = {
  kind: "text",
  text: "??",
  reading: { kind: "unreadable", message: "Can't read" },
};

const resolving: FieldDraft<string> = {
  kind: "text",
  text: "ab",
  reading: { kind: "resolving", attempt: 1 },
};

/** A field holding "now" in `phase`, with anything else `extra` sets. */
function field(
  phase: PhaseKind,
  extra: Partial<FieldState<string>> = {},
): FieldState<string> {
  return { ...createFieldState("now", []), phase: PHASES[phase], ...extra };
}

function reduce(
  state: FieldState<string>,
  action: FieldAction<string>,
): FieldState<string> {
  return fieldReducer(state, action);
}

describe("focus", () => {
  test("starts editing an idle field, both values the current one", () => {
    expect(reduce(field("idle"), { type: "focus" }).phase).toEqual({
      kind: "editing",
      initialValue: "now",
      committedValue: "now",
    });
  });

  test.each(["editing", "checking"] as const)("is ignored while %s", (kind) => {
    const state = field(kind);
    expect(reduce(state, { type: "focus" })).toBe(state);
  });

  test("brings a leaving field back to editing, keeping both values", () => {
    expect(reduce(field("leaving"), { type: "focus" }).phase).toEqual(
      PHASES.editing,
    );
  });
});

describe("edit", () => {
  const edit = { type: "edit", text: "new" } as const;
  const pending = { kind: "text", text: "new", reading: { kind: "pending" } };

  test("is ignored while idle", () => {
    const state = field("idle");
    expect(reduce(state, edit)).toBe(state);
  });

  test("puts the text in the draft, unread, and clears a refusal", () => {
    const next = reduce(field("editing", { refusal }), edit);
    expect(next.draft).toEqual(pending);
    expect(next.refusal).toBeNull();
    expect(next.phase).toBe(PHASES.editing);
    expect(next.value).toBe("now");
  });

  test("supersedes a pending check", () => {
    const next = reduce(field("checking"), edit);
    expect(next.draft).toEqual(pending);
    expect(next.phase).toEqual(PHASES.editing);
  });

  test("brings a leaving field back to editing", () => {
    const next = reduce(field("leaving"), edit);
    expect(next.draft).toEqual(pending);
    expect(next.phase).toEqual(PHASES.editing);
  });
});

describe("read", () => {
  const read = {
    type: "read",
    reading: { kind: "unreadable", message: "No" },
  } as const;

  test.each(Object.keys(PHASES) as PhaseKind[])(
    "stores how typed text reads while %s",
    (kind) => {
      const next = reduce(
        field(kind, {
          draft: { kind: "text", text: "x", reading: { kind: "pending" } },
        }),
        read,
      );
      expect(next.draft).toEqual({
        kind: "text",
        text: "x",
        reading: { kind: "unreadable", message: "No" },
      });
      expect(next.phase).toBe(PHASES[kind]);
    },
  );

  test.each(Object.keys(PHASES) as PhaseKind[])(
    "is ignored with no typed text while %s",
    (kind) => {
      const state = field(kind);
      expect(reduce(state, read)).toBe(state);
    },
  );

  test("ends the wait for text being resolved, keeping both values", () => {
    const next = reduce(field("checking", { draft: resolving }), read);
    expect(next.draft).toMatchObject({ reading: read.reading });
    expect(next.phase).toEqual(PHASES.editing);
  });
});

describe("resolve", () => {
  const resolve = {
    type: "resolve",
    trigger: "tab",
    attempt: 7,
    leaving: true,
  } as const;
  const unread: FieldDraft<string> = {
    kind: "text",
    text: "ab",
    reading: { kind: "pending" },
  };

  test("marks unread text resolving and waits in checking", () => {
    const next = reduce(field("editing", { draft: unread }), resolve);
    expect(next.draft).toEqual({
      kind: "text",
      text: "ab",
      reading: { kind: "resolving", attempt: 7 },
    });
    expect(next.phase).toEqual({
      kind: "checking",
      initialValue: "start",
      committedValue: "last",
      trigger: "tab",
      attempt: 7,
      leaving: true,
    });
  });

  test("is ignored for text already read", () => {
    const state = field("editing", { draft: typed });
    expect(reduce(state, resolve)).toBe(state);
  });

  test.each(["idle", "checking", "leaving"] as const)(
    "is ignored while %s",
    (kind) => {
      const state = field(kind, { draft: unread });
      expect(reduce(state, resolve)).toBe(state);
    },
  );
});

describe("change", () => {
  test.each(["idle", "editing", "leaving"] as const)(
    "sets the value and shows it formatted while %s",
    (kind) => {
      const next = reduce(field(kind, { draft: typed, refusal }), {
        type: "change",
        value: "other",
        text: null,
      });
      expect(next.value).toBe("other");
      expect(next.draft).toEqual({ kind: "current" });
      expect(next.refusal).toBeNull();
      expect(next.phase).toBe(PHASES[kind]);
    },
  );

  test("keeps typed text that reads as the value", () => {
    const next = reduce(field("editing"), {
      type: "change",
      value: "12",
      text: "12,",
    });
    expect(next.draft).toEqual({
      kind: "text",
      text: "12,",
      reading: { kind: "value", value: "12" },
    });
  });

  test("supersedes a pending check", () => {
    const next = reduce(field("checking"), {
      type: "change",
      value: "other",
      text: null,
    });
    expect(next.value).toBe("other");
    expect(next.phase).toEqual(PHASES.editing);
  });
});

describe("revert", () => {
  const revert = { type: "revert", draft: { kind: "current" } } as const;

  test.each(["idle", "editing", "leaving"] as const)(
    "replaces the draft while %s",
    (kind) => {
      const next = reduce(field(kind, { draft: typed }), revert);
      expect(next.draft).toEqual({ kind: "current" });
      expect(next.phase).toBe(PHASES[kind]);
    },
  );

  test("is ignored while checking", () => {
    const state = field("checking", { draft: typed });
    expect(reduce(state, revert)).toBe(state);
  });

  test("supersedes text being resolved", () => {
    const next = reduce(field("checking", { draft: resolving }), revert);
    expect(next.draft).toEqual({ kind: "current" });
    expect(next.phase).toEqual(PHASES.editing);
  });
});

describe("validated", () => {
  const messages: FieldMessage[] = [
    { severity: "warning", text: "Odd", code: null, source: "validate" },
  ];

  test.each(Object.keys(PHASES) as PhaseKind[])(
    "replaces the validation while %s",
    (kind) => {
      const next = reduce(field(kind), { type: "validated", messages });
      expect(next.validation).toBe(messages);
      expect(next.phase).toBe(PHASES[kind]);
    },
  );
});

describe("check", () => {
  const check = {
    type: "check",
    trigger: "tab",
    attempt: 7,
    leaving: true,
  } as const;

  test("starts checking an edit, keeping both values", () => {
    expect(reduce(field("editing"), check).phase).toEqual({
      kind: "checking",
      initialValue: "start",
      committedValue: "last",
      trigger: "tab",
      attempt: 7,
      leaving: true,
    });
  });

  test.each(["idle", "checking", "leaving"] as const)(
    "is ignored while %s",
    (kind) => {
      const state = field(kind);
      expect(reduce(state, check)).toBe(state);
    },
  );
});

describe("accept", () => {
  test.each(["editing", "checking"] as const)(
    "commits the value and keeps editing from %s",
    (kind) => {
      const next = reduce(field(kind, { draft: typed, refusal }), {
        type: "accept",
        next: "editing",
      });
      expect(next.phase).toEqual({
        kind: "editing",
        initialValue: "start",
        committedValue: "now",
      });
      expect(next.draft).toEqual({ kind: "current" });
      expect(next.refusal).toBeNull();
      expect(next.revealed).toBe(true);
    },
  );

  test("moves to leaving, committed, for Tab", () => {
    expect(
      reduce(field("editing"), { type: "accept", next: "leaving" }).phase,
    ).toEqual({
      kind: "leaving",
      initialValue: "start",
      committedValue: "now",
    });
  });

  test.each(["editing", "checking"] as const)(
    "ends the edit from %s when leaving",
    (kind) => {
      const next = reduce(field(kind), { type: "accept", next: "idle" });
      expect(next.phase).toEqual({ kind: "idle" });
      expect(next.revealed).toBe(true);
    },
  );

  test("keeps text that cannot be read", () => {
    const next = reduce(field("editing", { draft: garbled }), {
      type: "accept",
      next: "editing",
    });
    expect(next.draft).toBe(garbled);
  });

  test.each(["idle", "leaving"] as const)("is ignored while %s", (kind) => {
    const state = field(kind);
    expect(reduce(state, { type: "accept", next: "editing" })).toBe(state);
  });
});

describe("refuse", () => {
  test.each(["editing", "checking"] as const)(
    "stores the refusal and keeps editing from %s, values kept",
    (kind) => {
      const next = reduce(field(kind, { draft: typed }), {
        type: "refuse",
        message: refusal,
        next: "editing",
      });
      expect(next.refusal).toBe(refusal);
      expect(next.revealed).toBe(true);
      expect(next.phase).toEqual(PHASES.editing);
      expect(next.draft).toBe(typed);
      expect(next.value).toBe("now");
    },
  );

  test.each(["editing", "checking"] as const)(
    "ends the edit from %s when leaving",
    (kind) => {
      const next = reduce(field(kind), {
        type: "refuse",
        message: refusal,
        next: "idle",
      });
      expect(next.refusal).toBe(refusal);
      expect(next.phase).toEqual({ kind: "idle" });
    },
  );

  test.each(["idle", "leaving"] as const)("is ignored while %s", (kind) => {
    const state = field(kind);
    expect(
      reduce(state, { type: "refuse", message: refusal, next: "editing" }),
    ).toBe(state);
  });
});

describe("blur", () => {
  test("is ignored while idle", () => {
    const state = field("idle");
    expect(reduce(state, { type: "blur" })).toBe(state);
  });

  test("ends an edit that commits nothing, showing its messages", () => {
    const next = reduce(field("editing", { draft: garbled }), { type: "blur" });
    expect(next.phase).toEqual({ kind: "idle" });
    expect(next.revealed).toBe(true);
    expect(next.draft).toBe(garbled);
  });

  test("notes on a pending check that focus has gone", () => {
    expect(reduce(field("checking"), { type: "blur" }).phase).toEqual({
      ...PHASES.checking,
      leaving: true,
    });
  });

  test("ends a field Tab has committed", () => {
    expect(reduce(field("leaving"), { type: "blur" }).phase).toEqual({
      kind: "idle",
    });
  });
});

describe("sync", () => {
  const sync = { type: "sync", value: "prop", equal: false } as const;

  test("adopts a different value while idle, over any draft", () => {
    const next = reduce(field("idle", { draft: garbled, refusal }), sync);
    expect(next.value).toBe("prop");
    expect(next.draft).toEqual({ kind: "current" });
    expect(next.refusal).toBeNull();
  });

  test.each(["idle", "editing", "leaving"] as const)(
    "is ignored for an equal value while %s",
    (kind) => {
      const state = field(kind);
      expect(reduce(state, { ...sync, equal: true })).toBe(state);
    },
  );

  test.each(["editing", "leaving"] as const)(
    "adopts the value while %s with the value shown, as the committed one",
    (kind) => {
      const next = reduce(field(kind), sync);
      expect(next.value).toBe("prop");
      expect(next.phase).toEqual({ ...PHASES[kind], committedValue: "prop" });
    },
  );

  test.each(["editing", "leaving"] as const)(
    "is ignored while %s with typed text",
    (kind) => {
      const state = field(kind, { draft: typed });
      expect(reduce(state, sync)).toBe(state);
    },
  );

  test("is ignored while checking", () => {
    const state = field("checking");
    expect(reduce(state, sync)).toBe(state);
  });
});

describe("reveal", () => {
  const submit = { type: "reveal", moment: "submit" } as const;

  test.each(Object.keys(PHASES) as PhaseKind[])(
    "shows messages from now on while %s",
    (kind) => {
      const next = reduce(field(kind), submit);
      expect(next.revealed).toBe(true);
      expect(next.phase).toBe(PHASES[kind]);
    },
  );

  test("leaves a revealed field as it is", () => {
    const state = field("editing", { revealed: true });
    expect(reduce(state, submit)).toBe(state);
  });

  test("leaves a field as it is for a moment its rule ignores", () => {
    const state = field("editing");
    expect(reduce(state, { type: "reveal", moment: "input" })).toBe(state);
  });
});

describe("restart", () => {
  const tooShort: FieldMessage = {
    severity: "error",
    text: "Too short",
    code: null,
    source: "validate",
  };
  const restart = {
    type: "restart",
    value: "reset",
    validation: [tooShort],
  } as const;
  const startedOver = {
    value: "reset",
    draft: { kind: "current" },
    validation: [tooShort],
    refusal: null,
    revealed: false,
  };
  const focusedOn = { initialValue: "reset", committedValue: "reset" };

  test("starts an idle field over: value, validation, no text, refusal or reveal", () => {
    const next = reduce(
      field("idle", { draft: garbled, refusal, revealed: true }),
      restart,
    );
    expect(next).toEqual({ ...startedOver, phase: { kind: "idle" } });
  });

  test.each(["editing", "leaving"] as const)(
    "keeps a field %s focused, both its values the new one",
    (kind) => {
      const next = reduce(
        field(kind, { draft: typed, refusal, revealed: true }),
        restart,
      );
      expect(next).toEqual({ ...startedOver, phase: { kind, ...focusedOn } });
    },
  );

  test("drops a pending check of a focused field, which goes on editing", () => {
    const next = reduce(field("checking", { revealed: true }), restart);
    expect(next).toEqual({
      ...startedOver,
      phase: { kind: "editing", ...focusedOn },
    });
  });

  test("drops text being resolved, the field going on editing", () => {
    const next = reduce(field("checking", { draft: resolving }), restart);
    expect(next.draft).toEqual({ kind: "current" });
    expect(next.phase).toEqual({ kind: "editing", ...focusedOn });
  });

  test("ends idle a pending check whose focus has gone", () => {
    const next = reduce(
      field("checking", {
        phase: { ...PHASES.checking, leaving: true },
      }),
      restart,
    );
    expect(next).toEqual({ ...startedOver, phase: { kind: "idle" } });
  });

  test("hides messages even under a rule that reveals on input", () => {
    const next = fieldReducer(
      field("editing", { revealed: true }),
      restart,
      "input",
    );
    expect(next.revealed).toBe(false);
  });
});

describe("what reveals messages under each ShowMessages", () => {
  const moments = {
    edit: (show: ShowMessages) =>
      fieldReducer(field("editing"), { type: "edit", text: "new" }, show),
    change: (show: ShowMessages) =>
      fieldReducer(field("editing"), { type: "reveal", moment: "input" }, show),
    accept: (show: ShowMessages) =>
      fieldReducer(field("editing"), { type: "accept", next: "idle" }, show),
    refuse: (show: ShowMessages) =>
      fieldReducer(
        field("editing"),
        { type: "refuse", message: refusal, next: "editing" },
        show,
      ),
    blur: (show: ShowMessages) =>
      fieldReducer(field("editing"), { type: "blur" }, show),
    unreadable: (show: ShowMessages) =>
      fieldReducer(
        field("editing"),
        { type: "reveal", moment: "commit" },
        show,
      ),
    submit: (show: ShowMessages) =>
      fieldReducer(
        field("editing"),
        { type: "reveal", moment: "submit" },
        show,
      ),
  } satisfies Record<string, (show: ShowMessages) => FieldState<string>>;
  type Moment = keyof typeof moments;
  const revealing: Record<ShowMessages, readonly Moment[]> = {
    touched: ["accept", "refuse", "blur", "unreadable", "submit"],
    input: [
      "edit",
      "change",
      "accept",
      "refuse",
      "blur",
      "unreadable",
      "submit",
    ],
    submit: ["submit"],
    always: [
      "edit",
      "change",
      "accept",
      "refuse",
      "blur",
      "unreadable",
      "submit",
    ],
  };
  const cases = (Object.keys(revealing) as ShowMessages[]).flatMap((show) =>
    (Object.keys(moments) as Moment[]).map(
      (moment) => [show, moment, revealing[show].includes(moment)] as const,
    ),
  );

  test.each(cases)("under %s, %s reveals: %s", (show, moment, reveals) => {
    expect(moments[moment](show).revealed).toBe(reveals);
  });

  test("touched is the default", () => {
    expect(
      fieldReducer(field("editing"), { type: "edit", text: "new" }).revealed,
    ).toBe(false);
    expect(
      fieldReducer(field("editing"), { type: "accept", next: "idle" }).revealed,
    ).toBe(true);
  });
});
