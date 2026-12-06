import type {
  PopupOpenChange,
  TagDetails,
  Validator,
} from "@gridkitjs/forms-core";
import type { HTMLAttributes, ReactNode, Ref } from "react";
import type { InputBaseProps } from "../text/textInputProps";
import type { ChoiceHandle, OptionsProps } from "./selectProps";
import type { InvalidTags } from "./tagInputModel";

/** The props of a `TagInput`, whose value is a list of texts. */
export interface TagInputProps<T = unknown, F = undefined>
  extends
    OptionsProps<string, T, F>,
    Omit<
      InputBaseProps<readonly string[], HTMLInputElement, TagDetails>,
      "ref" | "handleRef"
    > {
  /** Shown while there is no tag and no text. Never a label. */
  readonly placeholder?: string | undefined;
  /** Inside the box, at the inline start. Read with the control. */
  readonly prefix?: ReactNode;
  /** Inside the box, at the inline end. Read with the control. */
  readonly suffix?: ReactNode;
  /** A button in the box that removes every tag, shown while there is one. */
  readonly clearable?: boolean | undefined;
  /** Texts that end a tag as they are typed, beside Enter; pasted text splits on line breaks too. Default `[","]`. */
  readonly separators?: readonly string[] | undefined;
  /** The same tag may be added twice. Default `false`: a repeat is refused. */
  readonly allowDuplicates?: boolean | undefined;
  /** Reads a piece of text as a tag; `null` refuses it. Default: trimmed, empty refused. */
  readonly parseTag?: ((text: string) => string | null) | undefined;
  /** Checks each tag as it is added, as a validator checks a text. */
  readonly validateTag?:
    Validator<string> | readonly Validator<string>[] | undefined;
  /**
   * A tag `validateTag` refuses: kept and marked, the field holding an
   * error naming it (`"mark"`), or left as text in the box with the
   * message (`"refuse"`). Default `"mark"`.
   */
  readonly invalidTags?: InvalidTags | undefined;
  /** The most tags; one past it is refused. */
  readonly maxCount?: number | undefined;
  /** Leaving the box turns its text into a tag, so it is not lost. Default `true`. */
  readonly addOnBlur?: boolean | undefined;
  /** At most this many chips while the field is not focused; as many as fit by default. */
  readonly maxChips?: number | undefined;
  /** The on-screen keyboard to show: `"email"` for addresses. */
  readonly inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  /** The popup of suggestions opened or closed, with why. */
  readonly onOpenChange?: ((change: PopupOpenChange) => void) | undefined;
  /** The `<input>`. */
  readonly ref?: Ref<HTMLInputElement> | undefined;
  readonly handleRef?: Ref<ChoiceHandle<readonly string[]>> | undefined;
}
