import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';

import {FreezeNotAllowedError} from '@gym/domain/gymErrors';
import {addDaysISO, today, type ISODate} from '@gym/domain/dates';
import {FREEZE_PRESETS, isValidFreezeDays} from '@gym/domain/freeze';
import {useMembersStore} from '../store/members.store';
import {freezeSchema, type FreezeValues} from '../validation/payments';

type Options = {memberId: number; endDate: ISODate; onSaved: () => void};

/** Freeze sheet: pause from today for N days; the end date moves out by N days. */
export function useFreezeForm({memberId, endDate, onSaved}: Options) {
  const freeze = useMembersStore(state => state.freeze);
  const [saveError, setSaveError] = useState<string | null>(null);
  const todayDate = today();

  const form = useForm<FreezeValues>({
    resolver: zodResolver(freezeSchema),
    defaultValues: {days: String(FREEZE_PRESETS[0])},
    mode: 'onSubmit',
  });
  const daysText = form.watch('days');
  const days = /^\d+$/.test(daysText.trim()) ? Number(daysText.trim()) : null;
  const valid = days !== null && isValidFreezeDays(days);

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    try {
      await freeze({memberId, days: Number(values.days.trim()), today: todayDate});
      onSaved();
    } catch (error) {
      setSaveError(error instanceof FreezeNotAllowedError ? 'freeze.errors.notAllowed' : 'freeze.errors.saveFailed');
    }
  });

  return {
    control: form.control,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    presets: FREEZE_PRESETS,
    days: valid ? days : null,
    setDays: (value: number) => form.setValue('days', String(value), {shouldValidate: true}),
    /** Preview for the sheet; null while the typed number is not valid. */
    frozenUntil: valid ? addDaysISO(todayDate, days - 1) : null,
    newEndDate: valid ? addDaysISO(endDate, days) : null,
    saveError,
    submit,
  };
}
