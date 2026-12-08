import { useForm } from "@tanstack/react-form";
import { Form, TextInput } from "@gridkitjs/forms";
import {
  focusFirstInvalid,
  FormsField,
  useFormsField,
  useFormWarnings,
} from "@gridkitjs/forms-tanstack-form";

export function TanStackFormOrder() {
  const form = useForm({
    defaultValues: { customer: null as string | null, note: "" },
    onSubmit: async () => {
      await warnings.store.check();
    },
    onSubmitInvalid: focusFirstInvalid,
  });
  const warnings = useFormWarnings(form);
  const customer = useFormsField({
    form,
    name: "customer",
    warn: [(value) => (value === "Test" ? "A test customer" : null)],
  });

  return (
    <Form
      noValidate
      aria-label="Order with TanStack Form"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextInput label="Customer" required {...customer.props} />
      <FormsField form={form} name="note">
        {({ props }) => <TextInput label="Note" {...props} />}
      </FormsField>
      <button type="submit">Save</button>
    </Form>
  );
}
