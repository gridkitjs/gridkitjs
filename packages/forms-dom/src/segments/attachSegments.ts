import {
  idleSegments,
  segmentAria,
  segmentReducer,
  segmentSpans,
  splitSegments,
  type ChangeSource,
  type FormsMessages,
  type SegmentAction,
  type SegmentContext,
  type SegmentEntry,
  type SegmentState,
  type SegmentStep,
  type TextEdit,
} from "@gridkitjs/forms-core";
import { attachFocusGroup } from "../form/attachFocusGroup";
import {
  attachTextInput,
  type TextInputController,
} from "../text/attachTextInput";

/** What `attachSegments` asks of the field it drives: a controller, or a part of a composite. */
export type SegmentsController<V, D extends object> = TextInputController<V, D>;

/** What a renderer can change about the segments while they are attached. */
export interface SegmentsOptions {
  /** The field's layout and how it reads, for the segment reducer. */
  readonly context: SegmentContext;
  /** The locale a month's name is read in, for its `aria-valuetext`. */
  readonly locale: Intl.LocalesArgument;
  /** For an empty segment's `aria-valuetext`. */
  readonly messages: FormsMessages;
  /** What Escape in a segment does: puts back the last committed value (`"revert"`, the default), or nothing. */
  readonly escape?: "revert" | "none" | undefined;
  /**
   * Whether `node`, outside the group, counts as inside the field: the
   * picker popup it opened, so focus moving there neither commits nor
   * blurs the field.
   */
  readonly isInside?: ((node: Node) => boolean) | undefined;
  /** F4 or Alt+ArrowDown in a segment: the renderer opens its picker. */
  readonly onOpenPicker?: ((nativeEvent: KeyboardEvent) => void) | undefined;
}

export interface AttachedSegments {
  /** Replaces the options, from the next event on, and redraws the segments. */
  readonly setOptions: (options: SegmentsOptions) => void;
  /** Focuses a segment, or the first empty one (the free-text box while it shows), as a click in the box does. */
  readonly focus: (segment?: number | "firstEmpty") => void;
  /** Where typing stands (the segment typed in, or the free-text box with the segments' text it opened over) and the text it holds. */
  readonly getState: () => SegmentState;
  /**
   * Types `text` where typing stands as though the keyboard had: into the
   * focused segment, or the free-text box while it shows. With focus
   * outside the group it focuses the first empty segment first, as a press
   * in the box does. For a renderer that opens the field from a key pressed
   * somewhere else, such as a grid cell's editor started by typing.
   */
  readonly type: (text: string) => void;
  /** Removes every listener, the free-text box's pipeline included. */
  readonly detach: () => void;
}

/** What a reported edit came from: the browser's event and what it typed. */
interface EditCause {
  readonly nativeEvent: Event | null;
  readonly inputType: string | null;
  readonly data: string | null;
  /** In place of the reducer's source: a drop is a paste to the reducer. */
  readonly source?: ChangeSource | undefined;
}

const NO_CAUSE: EditCause = { nativeEvent: null, inputType: null, data: null };

/**
 * `keyCode` is deprecated, but 229 is the only sign some engines give that
 * a key went to an input method, Android keyboards among them.
 */
interface LegacyKeyboardEvent {
  readonly keyCode: number;
}

/** The segment typing is in, or `null`. */
function segmentOf(entry: SegmentEntry): number | null {
  return entry.kind === "active" ||
    entry.kind === "typing" ||
    entry.kind === "composing"
    ? entry.segment
    : null;
}

/** Edits a segment's `beforeinput` reports that empty it. */
const EMPTYING = new Set([
  "deleteContentForward",
  "deleteWordBackward",
  "deleteWordForward",
  "deleteSoftLineBackward",
  "deleteSoftLineForward",
  "deleteHardLineBackward",
  "deleteHardLineForward",
  "deleteByCut",
  "deleteContent",
]);

/**
 * Drives a segmented date, time or date-time field: one native input per
 * segment (each marked `data-gridkit-forms-segment`, in typing order)
 * inside `group`, the segments' wrapper marked
 * `data-gridkit-forms-segments`, and a free-text box marked
 * `data-gridkit-forms-segment-text` for shortcuts and text that is not
 * segments. forms-core's `segmentReducer` decides every transition; this
 * turns the browser's events into its actions and applies what it returns:
 *
 * - `beforeinput` on a segment (typing, Android's keys, a cut, a drop),
 *   its `paste` and its composition events are actions. Every cancelable
 *   edit is prevented and each segment's text is written here, so a
 *   segment never holds what the reducer did not put there.
 * - Backspace and Delete, the arrows, PageUp and PageDown, Home and End are
 *   read from `keydown`. ArrowLeft and ArrowRight move by the segments'
 *   order on screen, so they follow a right-to-left field.
 * - A text change is reported to the controller as an edit: `onBeforeInput`
 *   first (refused, nothing changes), then `onInput` with the segment's
 *   place in the field's text as the edit's selection, from which the
 *   field's `details` names the segment. Steps report `source: "step"`.
 * - Focus entering the group starts the edit; moving between segments and
 *   the free-text box fires nothing; leaving finishes the segment (pads it,
 *   pivots a short year) and blurs the field, which commits. Enter
 *   finishes and commits; Tab finishes and commits, kept in the field when
 *   `onBeforeCommit` refuses; Escape reverts, or in the free-text box goes
 *   back to the segments.
 * - A press in the box outside a segment focuses the first empty segment;
 *   a press on the focused day period flips it.
 * - The free-text box runs forms-dom's text pipeline in group focus mode;
 *   its edits go through the reducer, which applies a one-letter shortcut
 *   at once and goes back to the segments when the box is emptied.
 *
 * After every change of the field it writes each segment's text, its
 * `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext`,
 * and, while focus is outside the group, shows the free-text box in place
 * of the segments when the text is not segments.
 *
 * It holds the reducer's `SegmentEntry`, its listeners (one
 * `AbortController`), the focus group and the free-text box's pipeline;
 * `detach` releases all of them.
 */
export function attachSegments<V, D extends object>(
  group: HTMLElement,
  controller: SegmentsController<V, D>,
  initialOptions: SegmentsOptions,
): AttachedSegments {
  let options = initialOptions;
  let state: SegmentState = idleSegments(controller.getText());
  // The segment a pointer pressed while it had focus: its click flips a
  // day period.
  let pressedFocused: HTMLInputElement | null = null;
  const listeners = new AbortController();
  const { signal } = listeners;

  function segmentInputs(): HTMLInputElement[] {
    return Array.from(
      group.querySelectorAll<HTMLInputElement>(
        "input[data-gridkit-forms-segment]",
      ),
    );
  }

  function textBox(): HTMLInputElement | null {
    return group.querySelector<HTMLInputElement>(
      "input[data-gridkit-forms-segment-text]",
    );
  }

  function segmentsWrapper(): HTMLElement | null {
    return group.querySelector<HTMLElement>("[data-gridkit-forms-segments]");
  }

  function activeElement(): Element | null {
    const root = group.getRootNode();
    return root instanceof Document || root instanceof ShadowRoot
      ? root.activeElement
      : null;
  }

  function focusWithin(): boolean {
    const active = activeElement();
    return active !== null && group.contains(active);
  }

  function caretToEnd(input: HTMLInputElement): void {
    input.setSelectionRange(input.value.length, input.value.length);
  }

  /** Moves focus where a step says, showing the segments or the free-text box first and hiding the other after. */
  function place(focus: SegmentStep["focus"]): void {
    if (focus === null) {
      return;
    }
    const box = textBox();
    const wrapper = segmentsWrapper();
    if (focus === "text") {
      if (box === null) {
        return;
      }
      box.hidden = false;
      if (activeElement() !== box) {
        box.focus();
      }
      caretToEnd(box);
      if (wrapper !== null) {
        wrapper.hidden = true;
      }
      return;
    }
    const input = segmentInputs()[focus];
    if (input === undefined) {
      return;
    }
    if (wrapper !== null) {
      wrapper.hidden = false;
    }
    if (activeElement() !== input) {
      input.focus();
    }
    caretToEnd(input);
    if (box !== null) {
      box.hidden = true;
    }
  }

  /**
   * The state, caught up with the controller's text when that changed from
   * outside (a controlled value, a revert, a clear, a commit), moving focus
   * between the segments and the free-text box when the change takes it
   * from one to the other.
   */
  function held(): SegmentState {
    const text = controller.getText();
    if (text !== state.text) {
      const step = segmentReducer(
        state,
        { type: "outside", text },
        options.context,
      );
      const moved =
        (state.entry.kind === "text") !== (step.state.entry.kind === "text");
      state = step.state;
      if (moved && focusWithin()) {
        place(step.focus);
      }
    }
    return state;
  }

  function setAttribute(
    element: Element,
    name: string,
    value: string | null,
  ): void {
    if (value === null) {
      element.removeAttribute(name);
    } else if (element.getAttribute(name) !== value) {
      element.setAttribute(name, value);
    }
  }

  /** Writes each segment's text and value attributes, and which face shows while focus is elsewhere. */
  function render(): void {
    const current = held();
    const { layout } = options.context;
    const texts = splitSegments(layout, current.text);
    const shown = texts ?? layout.segments.map(() => "");
    const active = activeElement();
    segmentInputs().forEach((input, index) => {
      const text = shown[index] ?? "";
      if (input.value !== text) {
        input.value = text;
        if (input === active) {
          caretToEnd(input);
        }
      }
      const aria = segmentAria(
        layout,
        index,
        shown,
        options.locale,
        options.messages,
      );
      setAttribute(
        input,
        "aria-valuenow",
        aria.valueNow === null ? null : String(aria.valueNow),
      );
      setAttribute(input, "aria-valuemin", String(aria.valueMin));
      setAttribute(input, "aria-valuemax", String(aria.valueMax));
      setAttribute(input, "aria-valuetext", aria.valueText);
    });
    if (!focusWithin()) {
      const free = current.entry.kind === "text" || texts === null;
      const box = textBox();
      const wrapper = segmentsWrapper();
      if (box !== null) {
        box.hidden = !free;
      }
      if (wrapper !== null) {
        wrapper.hidden = free;
      }
    }
  }

  /** The edit a step reports: the segment it was in as the selection, in the text it leaves. */
  function editFor(
    before: SegmentState,
    step: SegmentStep,
    cause: EditCause,
  ): TextEdit<Event> {
    const edited = segmentOf(before.entry);
    const span =
      edited === null
        ? undefined
        : segmentSpans(options.context.layout, step.state.text)?.[edited];
    return {
      text: step.state.text,
      source: cause.source ?? step.source ?? "typing",
      nativeEvent: cause.nativeEvent,
      input: {
        inputType: cause.inputType,
        data: cause.data,
        selectionStart: span?.[0] ?? null,
        selectionEnd: span?.[1] ?? null,
        isComposing: false,
      },
    };
  }

  /**
   * Applies a step: a text change goes to the app's `onBeforeInput`, which
   * may refuse it or type other text in its place, and then to the
   * controller; focus moves where the step says.
   */
  function apply(
    before: SegmentState,
    proposed: SegmentStep,
    cause: EditCause,
  ): void {
    let step = proposed;
    let { data } = cause;
    if (step.source !== null) {
      const verdict = controller.beforeInput({
        ...editFor(before, step, cause),
        cancelable: true,
      });
      if (verdict.kind === "prevent") {
        render();
        return;
      }
      if (verdict.kind === "rewrite") {
        step = segmentReducer(
          before,
          { type: "key", text: verdict.data },
          options.context,
        );
        data = verdict.data;
      }
    }
    if (step.source === null) {
      state = step.state;
    } else {
      report(before, step, editFor(before, step, { ...cause, data }));
    }
    place(step.focus);
    render();
  }

  /**
   * Reports a step's text to the controller. A shortcut applied at once is
   * reported first as the free text typed, so the events it fires name the
   * shortcut, and then as the segments it gave.
   */
  function report(
    before: SegmentState,
    step: SegmentStep,
    edit: TextEdit<Event>,
  ): void {
    if (step.applied !== undefined) {
      state = {
        entry:
          before.entry.kind === "text"
            ? before.entry
            : { kind: "text", before: before.text },
        text: step.applied,
      };
      controller.input({
        ...edit,
        text: step.applied,
        input: withoutPlace(edit),
      });
    }
    state = step.state;
    controller.input(edit);
  }

  /** An edit's input details with no place in the text: text that is not segments names no segment. */
  function withoutPlace(edit: TextEdit<Event>): TextEdit<Event>["input"] {
    return (
      edit.input && { ...edit.input, selectionStart: null, selectionEnd: null }
    );
  }

  function run(action: SegmentAction, cause: EditCause = NO_CAUSE): void {
    const before = held();
    apply(before, segmentReducer(before, action, options.context), cause);
  }

  /** Finishes the segment typed in, as Enter, Tab and leaving do before the field commits. */
  function finish(nativeEvent: Event): void {
    run({ type: "finish" }, { ...NO_CAUSE, nativeEvent });
  }

  function isComposing(event: KeyboardEvent): boolean {
    const legacy: LegacyKeyboardEvent = event;
    return (
      event.isComposing ||
      state.entry.kind === "composing" ||
      legacy.keyCode === 229
    );
  }

  /** ArrowLeft or ArrowRight from segment `index`: its neighbour on screen, or `null` at the edge. */
  function neighbourOnScreen(index: number, key: string): number | null {
    const inputs = segmentInputs();
    const byPosition = inputs
      .map((input, at) => ({ at, left: input.getBoundingClientRect().left }))
      .sort((a, b) => a.left - b.left);
    const position = byPosition.findIndex((entry) => entry.at === index);
    const next = byPosition[position + (key === "ArrowRight" ? 1 : -1)];
    return next?.at ?? null;
  }

  function onSegmentKey(
    event: KeyboardEvent,
    input: HTMLInputElement,
    index: number,
  ): void {
    const editable = !input.readOnly;
    const step = (
      direction: "up" | "down",
      size: "step" | "large" | "edge",
    ) => {
      event.preventDefault();
      if (editable) {
        run(
          { type: "step", direction, size },
          { nativeEvent: event, inputType: null, data: null },
        );
      }
    };
    switch (event.key) {
      case "Enter":
        finish(event);
        controller.commit("enter", event);
        return;
      case "Backspace":
      case "Delete":
        event.preventDefault();
        if (editable) {
          run(
            { type: event.key === "Backspace" ? "backspace" : "delete" },
            {
              nativeEvent: event,
              inputType:
                event.key === "Backspace"
                  ? "deleteContentBackward"
                  : "deleteContentForward",
              data: null,
            },
          );
        }
        return;
      case "ArrowUp":
        step("up", "step");
        return;
      case "ArrowDown":
        step("down", "step");
        return;
      case "PageUp":
        step("up", "large");
        return;
      case "PageDown":
        step("down", "large");
        return;
      case "Home":
        step("down", "edge");
        return;
      case "End":
        step("up", "edge");
        return;
      case "ArrowLeft":
      case "ArrowRight": {
        event.preventDefault();
        const to = neighbourOnScreen(index, event.key);
        if (to !== null) {
          run(
            { type: "focus", segment: to },
            { ...NO_CAUSE, nativeEvent: event },
          );
        }
        return;
      }
    }
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || isComposing(event)) {
      return;
    }
    const { target } = event;
    const inputs = segmentInputs();
    const index =
      target instanceof HTMLInputElement ? inputs.indexOf(target) : -1;
    const box = textBox();
    const inBox = target !== null && target === box;
    const input = inputs[index];
    if (!inBox && input === undefined) {
      return;
    }
    const modified = event.ctrlKey || event.altKey || event.metaKey;
    if (
      input !== undefined &&
      options.onOpenPicker !== undefined &&
      ((event.key === "F4" && !modified) ||
        (event.altKey && event.key === "ArrowDown"))
    ) {
      event.preventDefault();
      options.onOpenPicker(event);
      return;
    }
    switch (event.key) {
      case "Tab":
        if (modified) {
          return;
        }
        finish(event);
        if (controller.commit("tab", event).kind === "refused") {
          event.preventDefault();
        }
        return;
      case "Escape":
        if (modified || event.shiftKey) {
          return;
        }
        if (inBox && state.entry.kind === "text") {
          event.preventDefault();
          run(
            { type: "textEdit", text: "" },
            { ...NO_CAUSE, nativeEvent: event },
          );
        } else if (
          (options.escape ?? "revert") === "revert" &&
          controller.revert(event)
        ) {
          event.preventDefault();
        }
        return;
    }
    if (input !== undefined && !modified) {
      onSegmentKey(event, input, index);
    }
  }

  function onBeforeInput(event: InputEvent): void {
    const { target } = event;
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    const index = segmentInputs().indexOf(target);
    // An input method's text is not cancelable: it runs, and is read at its end.
    if (index < 0 || !event.cancelable || event.isComposing) {
      return;
    }
    // Chromium fires a line break's `beforeinput` for Enter in an `<input>`.
    // It edits nothing there, and cancelling it stops Enter submitting the form.
    if (
      event.inputType === "insertLineBreak" ||
      event.inputType === "insertParagraph"
    ) {
      return;
    }
    event.preventDefault();
    if (target.readOnly) {
      return;
    }
    const inputType = event.inputType;
    const cause: EditCause = {
      nativeEvent: event,
      inputType,
      data: event.data,
    };
    if (inputType === "insertText" || inputType === "insertReplacementText") {
      run({ type: "key", text: event.data ?? "" }, cause);
    } else if (
      inputType === "insertFromPaste" ||
      inputType === "insertFromDrop"
    ) {
      const text = event.dataTransfer?.getData("text/plain") ?? event.data;
      run(
        { type: "paste", text: text ?? "" },
        {
          ...cause,
          data: text,
          source: inputType === "insertFromDrop" ? "drop" : "paste",
        },
      );
    } else if (inputType === "deleteContentBackward") {
      run({ type: "backspace" }, cause);
    } else if (EMPTYING.has(inputType)) {
      run({ type: "delete" }, cause);
    }
  }

  /**
   * A paste on a segment: read whole, or typed into the segment when it
   * fits there. Read from the clipboard event, which every engine fills;
   * a drop arrives as its `beforeinput`.
   */
  function onPaste(event: ClipboardEvent): void {
    const { target } = event;
    if (
      !(target instanceof HTMLInputElement) ||
      !segmentInputs().includes(target)
    ) {
      return;
    }
    event.preventDefault();
    if (target.readOnly) {
      return;
    }
    const text = event.clipboardData?.getData("text/plain") ?? "";
    run(
      { type: "paste", text },
      {
        nativeEvent: event,
        inputType: "insertFromPaste",
        data: text,
        source: "paste",
      },
    );
  }

  function onCompositionStart(event: CompositionEvent): void {
    if (
      event.target instanceof HTMLInputElement &&
      segmentInputs().includes(event.target)
    ) {
      run({ type: "compositionStart" });
    }
  }

  function onCompositionEnd(event: CompositionEvent): void {
    const { target } = event;
    if (
      !(target instanceof HTMLInputElement) ||
      state.entry.kind !== "composing"
    ) {
      return;
    }
    // The input method wrote into the segment; the reducer types what it
    // composed from the segment's text before it began.
    const before = splitSegments(options.context.layout, state.text);
    target.value = before?.[state.entry.segment] ?? "";
    run(
      { type: "compositionEnd", text: event.data },
      {
        nativeEvent: event,
        inputType: "insertCompositionText",
        data: event.data,
      },
    );
  }

  /** An edit that slipped past `beforeinput` is undone: the segments show only what the reducer wrote. */
  function onInput(event: Event): void {
    if (
      event.target instanceof HTMLInputElement &&
      segmentInputs().includes(event.target) &&
      state.entry.kind !== "composing"
    ) {
      render();
    }
  }

  function onFocusIn(event: FocusEvent): void {
    const { target } = event;
    const box = textBox();
    const index =
      target instanceof HTMLInputElement ? segmentInputs().indexOf(target) : -1;
    const inBox = target !== null && target === box;
    if (index < 0 && !inBox) {
      return;
    }
    const current = held();
    if (current.entry.kind === "idle") {
      controller.focus(event);
    }
    if (inBox) {
      if (state.entry.kind !== "text") {
        run({ type: "focus", segment: 0 }, { ...NO_CAUSE, nativeEvent: event });
      }
      return;
    }
    if (segmentOf(state.entry) !== index) {
      run(
        { type: "focus", segment: index },
        { ...NO_CAUSE, nativeEvent: event },
      );
    }
  }

  /**
   * Focus left the group: the segment typed in is finished and reported
   * while the field still knows where typing stood, then the field blurs,
   * which commits it.
   */
  function leave(nativeEvent: FocusEvent): void {
    const before = held();
    if (before.entry.kind === "idle") {
      return;
    }
    const step = segmentReducer(before, { type: "leave" }, options.context);
    if (step.source !== null) {
      const edit = editFor(before, step, { ...NO_CAUSE, nativeEvent });
      const verdict = controller.beforeInput({ ...edit, cancelable: true });
      if (verdict.kind !== "prevent") {
        state = { entry: before.entry, text: step.state.text };
        controller.input(edit);
      }
    }
    controller.blur(nativeEvent);
    state = idleSegments(controller.getText());
    render();
  }

  function focusSegment(segment: number | "firstEmpty" = "firstEmpty"): void {
    const current = held();
    const { layout } = options.context;
    const texts = splitSegments(layout, current.text);
    if (texts === null || current.entry.kind === "text") {
      const box = textBox();
      if (box !== null) {
        box.hidden = false;
        box.focus();
      }
      return;
    }
    const index =
      segment === "firstEmpty"
        ? Math.max(
            texts.findIndex((text) => text === ""),
            0,
          )
        : segment;
    segmentInputs()[index]?.focus();
  }

  function isOwnControl(target: EventTarget | null): boolean {
    return (
      target instanceof Element &&
      target.closest("input, button, select, textarea, a, label") !== null
    );
  }

  group.addEventListener("keydown", onKeyDown, { signal });
  group.addEventListener("beforeinput", onBeforeInput, { signal });
  group.addEventListener("input", onInput, { signal });
  group.addEventListener("paste", onPaste, { signal });
  group.addEventListener("compositionstart", onCompositionStart, { signal });
  group.addEventListener("compositionend", onCompositionEnd, { signal });
  group.addEventListener("focusin", onFocusIn, { signal });
  // A press on the box around the segments keeps focus where it is, rather
  // than blurring the field, and the click that follows focuses a segment.
  group.addEventListener(
    "mousedown",
    (event) => {
      if (!isOwnControl(event.target) && focusWithin()) {
        event.preventDefault();
      }
    },
    { signal },
  );
  group.addEventListener(
    "pointerdown",
    (event) => {
      const { target } = event;
      pressedFocused =
        target instanceof HTMLInputElement &&
        target === activeElement() &&
        segmentInputs().includes(target)
          ? target
          : null;
    },
    { signal },
  );
  group.addEventListener(
    "click",
    (event) => {
      const { target } = event;
      const inputs = segmentInputs();
      const disabled = inputs.every((input) => input.disabled);
      if (!isOwnControl(target)) {
        if (!disabled) {
          focusSegment("firstEmpty");
        }
        return;
      }
      const index =
        target instanceof HTMLInputElement ? inputs.indexOf(target) : -1;
      const pressed = pressedFocused;
      pressedFocused = null;
      if (
        index >= 0 &&
        pressed !== null &&
        pressed === target &&
        !pressed.readOnly &&
        options.context.layout.segments[index]?.type === "dayPeriod"
      ) {
        run(
          { type: "step", direction: "up", size: "step" },
          { nativeEvent: event, inputType: null, data: null },
        );
      }
    },
    { signal },
  );

  const focusGroup = attachFocusGroup(group, {
    onLeave: (_by, nativeEvent) => {
      leave(nativeEvent);
    },
    isInside: (node) => options.isInside?.(node) === true,
  });

  // The free-text box edits the field through the reducer, which applies a
  // one-letter shortcut at once and goes back to the segments when the box
  // is emptied.
  const boxController: TextInputController<V, D> = {
    ...controller,
    input: (edit) => {
      if (edit.input?.isComposing === true || held().entry.kind !== "text") {
        controller.input(edit);
        return;
      }
      const before = state;
      const step = segmentReducer(
        before,
        { type: "textEdit", text: edit.text, source: edit.source },
        options.context,
      );
      // A shortcut applied at once leaves segments, where the box's caret
      // names no segment.
      report(
        before,
        step,
        step.state.text === edit.text
          ? edit
          : { ...edit, text: step.state.text, input: withoutPlace(edit) },
      );
      place(step.focus);
      render();
    },
  };
  const box = textBox();
  const boxPipeline =
    box === null
      ? null
      : attachTextInput(box, boxController, { focus: "group", escape: "none" });

  const unsubscribe = controller.subscribe(render);

  // A segment focused before it was attached (`autofocus`) starts its edit now.
  const focused = activeElement();
  if (focused instanceof HTMLInputElement) {
    const index = segmentInputs().indexOf(focused);
    if (index >= 0) {
      controller.focus(null);
      run({ type: "focus", segment: index });
    }
  }
  render();

  return {
    setOptions: (next) => {
      options = next;
      render();
    },
    focus: focusSegment,
    getState: () => state,
    type: (text) => {
      if (!focusWithin()) {
        focusSegment("firstEmpty");
      }
      const focused = activeElement();
      if (focused !== null && focused === textBox()) {
        boxPipeline?.type(text);
        return;
      }
      if (
        focused instanceof HTMLInputElement &&
        segmentInputs().includes(focused) &&
        !focused.readOnly
      ) {
        run(
          { type: "key", text },
          { nativeEvent: null, inputType: "insertText", data: text },
        );
      }
    },
    detach: () => {
      listeners.abort();
      focusGroup.detach();
      boxPipeline?.detach();
      unsubscribe();
    },
  };
}
