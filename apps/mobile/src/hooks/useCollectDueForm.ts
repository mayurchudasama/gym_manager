import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';

import {PaymentExceedsDueError} from '@gym/domain/gymErrors';
import {today} from '@gym/domain/dates';
import type {Member} from '@gym/domain/members';
import {parseRupees} from '@gym/domain/money';
import {useMembersStore} from '../store/members.store';
import {collectSchema, type CollectValues} from '../validation/payments';
import {useWhatsAppReceipt} from './useWhatsAppReceipt';

type Options = {member: Pick<Member, 'id' | 'name' | 'mobile'>; totalDue: number; onSaved: () => void};

/** Collect due sheet: amount defaults to everything owed; older dues are cleared first. */
export function useCollectDueForm({member, totalDue, onSaved}: Options) {
  const collect = useMembersStore(state => state.collect);
  const receipt = useWhatsAppReceipt();
  const [saveError, setSaveError] = useState<string | null>(null);

  const form = useForm<CollectValues>({
    resolver: zodResolver(collectSchema),
    defaultValues: {amount: String(totalDue), mode: 'cash', sendReceipt: true},
    mode: 'onSubmit',
  });
  const [mode, sendReceipt] = form.watch(['mode', 'sendReceipt']);

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    const amount = parseRupees(values.amount) ?? 0;
    if (amount > totalDue) {
      form.setError('amount', {message: 'payments.errors.moreThanDue'});
      return;
    }
    const todayDate = today();
    try {
      const dueAfter = await collect({memberId: member.id, amount, mode: values.mode, today: todayDate});
      if (values.sendReceipt) {
        await receipt.send({name: member.name, mobile: member.mobile, received: amount, mode: values.mode, date: todayDate, dueAfter});
      }
      onSaved();
    } catch (error) {
      if (error instanceof PaymentExceedsDueError) form.setError('amount', {message: 'payments.errors.moreThanDue'});
      else setSaveError('payments.errors.saveFailed');
    }
  });

  return {
    control: form.control,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    mode,
    setMode: (value: CollectValues['mode']) => form.setValue('mode', value),
    sendReceipt,
    setSendReceipt: (value: boolean) => form.setValue('sendReceipt', value),
    saveError,
    submit,
  };
}
