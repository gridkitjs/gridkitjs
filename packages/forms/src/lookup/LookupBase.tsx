import type { OptionKey } from "@gridkitjs/forms-core";
import { useState } from "react";
import { InputFrame } from "../text/parts";
import type {
  LookupBaseProps,
  MultipleLookupBaseProps,
  SingleLookupBaseProps,
} from "./lookupBaseProps";
import { LookupControl } from "./LookupControl";
import { multipleLookupShape, singleLookupShape } from "./lookupModel";

function SingleLookup<K extends OptionKey, R, F>(
  props: SingleLookupBaseProps<K, R, F>,
) {
  const [shape] = useState(singleLookupShape<K, R>);
  return <LookupControl {...props} shape={shape} />;
}

function MultipleLookup<K extends OptionKey, R, F>(
  props: MultipleLookupBaseProps<K, R, F>,
) {
  const [shape] = useState(multipleLookupShape<K, R>);
  return <LookupControl {...props} shape={shape} />;
}

/**
 * The part of a lookup that needs no grid: a code field whose typed code
 * resolves on commit (Enter, Tab or leaving it) to the record with that
 * code, at once from what is loaded or by asking the source, and
 * otherwise stays as typed with an error; suggestions in columns as the
 * code is typed; and read-only description fields showing the chosen
 * record. With `multiple` it holds several records as chips, and each
 * code resolved adds one. `@gridkitjs/forms-lookup` draws it as `Lookup`.
 */
export function LookupBase<K extends OptionKey, R = unknown, F = undefined>(
  props: LookupBaseProps<K, R, F>,
) {
  return (
    <InputFrame
      label={props.label}
      description={props.description}
      id={props.id}
      mode={props.mode}
      density={props.density}
      readOnly={props.readOnly}
      disabled={props.disabled}
    >
      {props.multiple === true ? (
        <MultipleLookup {...props} />
      ) : (
        <SingleLookup {...props} />
      )}
    </InputFrame>
  );
}
