import { useState } from 'react';
import { FieldErrors, hasErrors } from '../utils/validation';

type FieldOf<TValues> = Extract<keyof TValues, string>;

export interface FormState<TValues extends Record<string, unknown>> {
  values: TValues;
  errors: FieldErrors<FieldOf<TValues>>;
  /** Updates a field and clears its error, so it disappears while the user fixes it. */
  setField: <TField extends FieldOf<TValues>>(
    field: TField,
  ) => (value: TValues[TField]) => void;
  /** Runs onValid only when the values pass the format checks. */
  handleSubmit: (onValid: (values: TValues) => void) => () => void;
}

export function useForm<TValues extends Record<string, unknown>>(
  initialValues: TValues,
  validate: (values: TValues) => FieldErrors<FieldOf<TValues>>,
): FormState<TValues> {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors<FieldOf<TValues>>>({});

  const setField =
    <TField extends FieldOf<TValues>>(field: TField) =>
    (value: TValues[TField]) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
    };

  const handleSubmit = (onValid: (values: TValues) => void) => () => {
    const found = validate(values);
    setErrors(found);
    if (!hasErrors(found)) {
      onValid(values);
    }
  };

  return { values, errors, setField, handleSubmit };
}
