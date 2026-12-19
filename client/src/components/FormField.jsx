import { useId } from 'react';

/** Accessible labelled field. `children` receives { id, describedBy, invalid } to spread on the control. */
export default function FormField({ label, error, hint, required, children }) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children({
        id,
        required: required || undefined,
        'aria-required': required ? 'true' : undefined,
        'aria-describedby': describedBy,
        'aria-invalid': error ? 'true' : undefined,
        className: `input ${error ? 'input-error' : ''}`,
      })}
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
