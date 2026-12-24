import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';

import {addDaysISO, today} from '@gym/domain/dates';
import type {Gender, NewFeeError} from '@gym/domain/fees';
import {parseRupees} from '@gym/domain/money';
import {useFeesStore} from '../store/fees.store';
import {feeEditSchema, type FeeEditValues} from '../validation/feeEdit';

const ERROR_KEYS: Record<NewFeeError, string> = {
  amountInvalid: 'fees.edit.errors.amountInvalid',
  amountTooLarge: 'fees.edit.errors.amountTooLarge',
  effectiveFromPast: 'fees.edit.errors.datePast',
};

/** Edit fee sheet: new fee, effective from (default tomorrow), optional reason. */
export function useFeeEditForm(params: {gender: Gender; packageId: number; onSaved: () => void}) {
  const addFee = useFeesStore(state => state.addFee);
  const [saveError, setSaveError] = useState<string | null>(null);
  const minDate = today();

  const form = useForm<FeeEditValues>({
    resolver: zodResolver(feeEditSchema),
    defaultValues: {amount: '', effectiveFrom: addDaysISO(minDate, 1), reason: ''},
    mode: 'onSubmit',
  });

  const effectiveFrom = form.watch('effectiveFrom');

  const setEffectiveFrom = (value: string) => {
    form.setValue('effectiveFrom', value, {shouldValidate: false});
    form.clearErrors('effectiveFrom');
  };

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    const amount = parseRupees(values.amount);
    if (amount === null) {
      form.setError('amount', {message: 'fees.edit.errors.amountInvalid'});
      return;
    }
    try {
      const error = await addFee({
        gender: params.gender,
        packageId: params.packageId,
        amount,
        effectiveFrom: values.effectiveFrom,
        reason: values.reason,
      });
      if (error) {
        form.setError(error === 'effectiveFromPast' ? 'effectiveFrom' : 'amount', {message: ERROR_KEYS[error]});
        return;
      }
      params.onSaved();
    } catch {
      setSaveError('fees.edit.errors.saveFailed');
    }
  });

  return {
    control: form.control,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    effectiveFrom,
    minDate,
    setEffectiveFrom,
    submit,
    saveError,
  };
}
