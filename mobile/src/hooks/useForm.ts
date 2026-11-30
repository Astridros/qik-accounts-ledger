import { useState } from 'react';
import { FieldErrors, hasErrors } from '../utils/validation';

export interface FormState<TValues extends Record<string, string>> {
  values: TValues;
  errors: FieldErrors<Extract<keyof TValues, string>>;
  /** Updates a field and clears its error, so it disappears while the user fixes it. */
  setField: (field: Extract<keyof TValues, string>) => (text: string) => void;
  /** Runs onValid only when the values pass the format checks. */
  handleSubmit: (onValid: (values: TValues) => void) => () => void;
}

export function useForm<TValues extends Record<string, string>>(
  initialValues: TValues,
  validate: (values: TValues) => FieldErrors<Extract<keyof TValues, string>>,
): FormState<TValues> {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<
    FieldErrors<Extract<keyof TValues, string>>
  >({});

  const setField =
    (field: Extract<keyof TValues, string>) => (text: string) => {
      setValues((current) => ({ ...current, [field]: text }));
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
