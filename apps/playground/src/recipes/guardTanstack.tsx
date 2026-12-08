import { useForm, useSelector } from "@tanstack/react-form";
import { Form, NumberInput, TextInput } from "@gridkitjs/forms";
import { useFormsField } from "@gridkitjs/forms-tanstack-form";
import { useLeaveGuard } from "./useLeaveGuard";

interface Customer {
  readonly name: string | null;
  readonly creditLimit: number | null;
}

const loaded: Customer = { name: "Balkan Logistics", creditLimit: 5000 };

export function App({ onClose }: { readonly onClose: () => void }) {
  const form = useForm({
    defaultValues: loaded,
    onSubmit: ({ value, formApi }) => {
      // The saved values are the new defaults, so the form is clean.
      formApi.reset(value);
    },
  });
  const name = useFormsField({ form, name: "name" });
  const creditLimit = useFormsField({ form, name: "creditLimit" });
  const changed = useSelector(form.store, (state) => !state.isDefaultValue);
  const confirmLeave = useLeaveGuard(changed);

  return (
    <Form
      noValidate
      aria-label="Customer"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <TextInput label="Name" {...name.props} />
      <NumberInput label="Credit limit" {...creditLimit.props} />
      <button type="submit">Save</button>
      <button
        type="button"
        onClick={() => {
          if (confirmLeave()) {
            onClose();
          }
        }}
      >
        Close
      </button>
    </Form>
  );
}
