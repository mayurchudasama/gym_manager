import {zodResolver} from '@hookform/resolvers/zod';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {callGym} from '../api/gymApi';
import type {MemberDetail} from '@gym/domain/gymCalls';
import {NoFeeRateError, PaymentExceedsDueError} from '@gym/domain/gymErrors';
import {compareISODate, membershipEndDate, today, type ISODate} from '@gym/domain/dates';
import {coverageEnd, packageOptions, totalDue} from '@gym/domain/members';
import {parseRupees} from '@gym/domain/money';
import {renewalStartDate} from '@gym/domain/payments';
import {useFeesStore} from '../store/fees.store';
import {useMembersStore} from '../store/members.store';
import {renewSchema, type RenewValues} from '../validation/payments';
import {useWhatsAppReceipt} from './useWhatsAppReceipt';

type LoadState = {status: 'loading' | 'error' | 'missing'} | {status: 'ready'; detail: MemberDetail};

/** Why the new package starts when it does, for the note at the top of Renew. */
export type RenewTiming = {kind: 'afterCurrent'; currentEnd: ISODate} | {kind: 'expired'; currentEnd: ISODate} | {kind: 'first'};

export function useRenewForm(memberId: number, onSaved: () => void) {
  const {status: feeStatus, rates, packages: allPackages, load: loadFees} = useFeesStore();
  const renew = useMembersStore(state => state.renew);
  const receipt = useWhatsAppReceipt();
  const [state, setState] = useState<LoadState>({status: 'loading'});
  const [saveError, setSaveError] = useState<string | null>(null);
  const receivedEdited = useRef(false);
  const todayDate = today();

  const loadMember = useCallback(async () => {
    setState({status: 'loading'});
    try {
      const detail = await callGym('getMemberDetail', memberId);
      setState(detail ? {status: 'ready', detail} : {status: 'missing'});
    } catch {
      setState({status: 'error'});
    }
  }, [memberId]);

  useEffect(() => {
    void loadMember();
  }, [loadMember]);

  useEffect(() => {
    if (feeStatus === 'idle') void loadFees();
  }, [feeStatus, loadFees]);

  const detail = state.status === 'ready' ? state.detail : null;
  const memberships = useMemo(() => detail?.memberships ?? [], [detail]);

  const form = useForm<RenewValues>({
    resolver: zodResolver(renewSchema),
    defaultValues: {packageId: null, received: '', mode: 'cash', sendReceipt: true},
    mode: 'onSubmit',
  });

  const [packageId, mode, sendReceipt] = form.watch(['packageId', 'mode', 'sendReceipt']);

  const startDate = renewalStartDate(memberships, todayDate);
  const latestEnd = coverageEnd(memberships);
  let timing: RenewTiming = {kind: 'first'};
  if (latestEnd !== null) {
    timing = compareISODate(latestEnd, todayDate) < 0 ? {kind: 'expired', currentEnd: latestEnd} : {kind: 'afterCurrent', currentEnd: latestEnd};
  }

  const packages = useMemo(
    () => (detail ? packageOptions(allPackages, rates, detail.member.gender, startDate) : []),
    [allPackages, rates, detail, startDate],
  );
  // Starts on the package the member had last time (memberships come newest first), if it is still sold.
  const selected =
    packages.find(p => p.id === packageId) ?? packages.find(p => p.id === memberships[0]?.packageId) ?? packages[0] ?? null;
  const fee = selected?.amount ?? null;
  const endDate = selected ? membershipEndDate(startDate, selected.months) : startDate;
  const previousDue = totalDue(memberships);
  const total = fee === null ? null : fee + previousDue;

  // "Amount received" defaults to the total payable and follows it until the owner types something else.
  useEffect(() => {
    if (total !== null && !receivedEdited.current) form.setValue('received', String(total));
  }, [total, form]);

  const setReceived = (value: string) => {
    receivedEdited.current = true;
    form.setValue('received', value);
  };

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    if (!detail || !selected || total === null) {
      setSaveError('renew.errors.noFee');
      return;
    }
    const received = values.received.trim() === '' ? 0 : parseRupees(values.received) ?? -1;
    if (received < 0 || received > total) {
      form.setError('received', {message: 'renew.errors.tooMuch'});
      return;
    }
    try {
      const result = await renew({memberId, packageId: selected.id, received, mode: values.mode, today: todayDate});
      if (values.sendReceipt) {
        await receipt.send({
          name: detail.member.name,
          mobile: detail.member.mobile,
          received,
          mode: values.mode,
          date: todayDate,
          dueAfter: result.dueAfter,
          renewal: {months: selected.months, packageName: selected.packageName, startDate: result.startDate, endDate: result.endDate},
        });
      }
      onSaved();
    } catch (error) {
      if (error instanceof PaymentExceedsDueError) form.setError('received', {message: 'renew.errors.tooMuch'});
      else if (error instanceof NoFeeRateError) setSaveError('renew.errors.noFee');
      else setSaveError('renew.errors.saveFailed');
    }
  });

  return {
    status: state.status === 'ready' && feeStatus === 'error' ? 'error' : state.status,
    ready: state.status === 'ready' && feeStatus === 'ready',
    retry: () => {
      void loadMember();
      if (feeStatus !== 'ready') void loadFees();
    },
    member: detail?.member ?? null,
    control: form.control,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    timing,
    packages,
    packageId: selected?.id ?? null,
    setPackageId: (value: number) => form.setValue('packageId', value),
    mode,
    setMode: (value: RenewValues['mode']) => form.setValue('mode', value),
    sendReceipt,
    setSendReceipt: (value: boolean) => form.setValue('sendReceipt', value),
    setReceived,
    startDate,
    endDate,
    fee,
    previousDue,
    total,
    saveError,
    submit,
  };
}
