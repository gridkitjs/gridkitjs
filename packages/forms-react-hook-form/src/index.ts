// Binds GridKit forms inputs to react-hook-form. The library holds every
// value, error and flag; this package only wires them to the inputs.
export { INPUT_RULE } from "./inputRule";
export {
  FormsController,
  useFormsController,
  type FormsControllerProps,
  type UseFormsControllerProps,
  type UseFormsControllerReturn,
} from "./useFormsController";
export { withInputErrors } from "./withInputErrors";
