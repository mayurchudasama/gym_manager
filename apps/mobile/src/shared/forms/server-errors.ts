import type {FieldValues, Path, UseFormSetError} from 'react-hook-form';
import type {AppError} from '../../api/api-error';

export function applyServerFieldErrors<T extends FieldValues>(error: AppError, aliases: Record<string, Path<T>>, setError: UseFormSetError<T>): boolean {
  let mapped = false;
  for (const [backendField, message] of Object.entries(error.fieldErrors ?? {})) {
    const formField = aliases[backendField];
    if (!formField) continue;
    setError(formField, {type: 'server', message});
    mapped = true;
  }
  return mapped;
}
