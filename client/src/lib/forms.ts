import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/api/client';

/**
 * Map backend validation errors (`errors: [{ field, message }]`) onto form fields.
 * Returns the message to show at form level when nothing could be mapped.
 */
export function applyServerErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>, fields: readonly string[]): string | null {
  if (!(err instanceof ApiError)) return err instanceof Error ? err.message : 'Something went wrong.';
  let mapped = 0;
  for (const fe of err.fieldErrors) {
    const root = fe.field.split('.')[0];
    if (fields.includes(root)) {
      setError(root as Path<T>, { type: 'server', message: fe.message });
      mapped++;
    }
  }
  if (mapped && mapped === err.fieldErrors.length) return null;
  const unmapped = err.fieldErrors.filter((fe) => !fields.includes(fe.field.split('.')[0]));
  return unmapped.length ? unmapped.map((e) => `${e.field}: ${e.message}`).join(' · ') : err.message;
}
