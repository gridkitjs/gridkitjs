import { useForm } from "react-hook-form";
import { Form, NumberInput, TextInput } from "@gridkitjs/forms";
import { useFormsController } from "@gridkitjs/forms-react-hook-form";
import { useLeaveGuard } from "./useLeaveGuard";

interface Customer {
  readonly name: string | null;
  readonly creditLimit: number | null;
}

export function App({ onClose }: { readonly onClose: () => void }) {
  const { control, handleSubmit, reset, formState } = useForm<Customer>({
    defaultValues: { name: "Balkan Logistics", creditLimit: 5000 },
  });
  const name = useFormsController({ control, name: "name" });
  const creditLimit = useFormsController({ control, name: "creditLimit" });
  const confirmLeave = useLeaveGuard(formState.isDirty);

  return (
    <Form
      noValidate
      aria-label="Customer"
      onSubmit={(event) => {
        void handleSubmit((customer) => {
          // The saved values are the new defaults, so the form is clean.
          reset(customer);
        })(event);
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
