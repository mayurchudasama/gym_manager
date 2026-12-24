import {zodResolver} from '@hookform/resolvers/zod';
import {useEffect, useMemo, useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {DuplicateMobileError, PaymentExceedsFeeError} from '@gym/domain/gymErrors';
import {addDaysISO, membershipEndDate, today} from '@gym/domain/dates';
import {normalizeMobile, packageOptions} from '@gym/domain/members';
import {parseRupees} from '@gym/domain/money';
import {useFeesStore} from '../store/fees.store';
import {useMembersStore} from '../store/members.store';
import {addMemberSchema, type AddMemberValues} from '../validation/addMember';

/** How far back an old ledger member can start, and how far ahead a new one. */
const MAX_DAYS_BACK = 730;
const MAX_DAYS_AHEAD = 60;

export function useAddMemberForm(onSaved: (memberId: number) => void) {
  const {status: feeStatus, rates, packages: allPackages, load: loadFees} = useFeesStore();
  const addMember = useMembersStore(state => state.add);
  const [duplicate, setDuplicate] = useState<{id: number; name: string} | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const paidEdited = useRef(false);
  const todayDate = today();

  useEffect(() => {
    if (feeStatus === 'idle') void loadFees();
  }, [feeStatus, loadFees]);

  const form = useForm<AddMemberValues>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: {name: '', mobile: '', address: '', gender: 'M', packageId: null, startDate: todayDate, paidNow: '', mode: 'cash'},
    mode: 'onSubmit',
  });

  const [gender, packageId, startDate] = form.watch(['gender', 'packageId', 'startDate']);

  const packages = useMemo(() => packageOptions(allPackages, rates, gender, startDate), [allPackages, rates, gender, startDate]);

  const selected = packages.find(p => p.id === packageId) ?? packages[0] ?? null;
  const fee = selected?.amount ?? null;
  const endDate = selected ? membershipEndDate(startDate, selected.months) : startDate;

  // "Paid now" defaults to the fee and follows it until the owner types a different amount.
  useEffect(() => {
    if (fee !== null && !paidEdited.current) form.setValue('paidNow', String(fee));
  }, [fee, form]);

  const setPaidNow = (value: string) => {
    paidEdited.current = true;
    form.setValue('paidNow', value);
  };

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    setDuplicate(null);
    const mobile = normalizeMobile(values.mobile);
    if (!mobile) {
      form.setError('mobile', {message: 'members.add.errors.mobileInvalid'});
      return;
    }
    if (!selected || fee === null) {
      setSaveError('members.add.errors.noFee');
      return;
    }
    const paid = values.paidNow.trim() === '' ? 0 : parseRupees(values.paidNow) ?? -1;
    if (paid < 0 || paid > fee) {
      form.setError('paidNow', {message: 'members.add.errors.paidTooMuch'});
      return;
    }
    try {
      const id = await addMember({
        name: values.name,
        mobile,
        address: values.address,
        gender: values.gender,
        packageId: selected.id,
        startDate: values.startDate,
        paidNow: paid,
        mode: values.mode,
        today: todayDate,
      });
      onSaved(id);
    } catch (error) {
      if (error instanceof DuplicateMobileError) {
        setDuplicate({id: error.existingMemberId, name: error.existingName});
      } else if (error instanceof PaymentExceedsFeeError) {
        form.setError('paidNow', {message: 'members.add.errors.paidTooMuch'});
      } else {
        setSaveError('members.add.errors.saveFailed');
      }
    }
  });

  return {
    ready: feeStatus === 'ready',
    feesFailed: feeStatus === 'error',
    retryFees: loadFees,
    control: form.control,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    gender,
    packageId: selected?.id ?? null,
    startDate,
    setGender: (value: AddMemberValues['gender']) => form.setValue('gender', value),
    setPackageId: (value: number) => form.setValue('packageId', value),
    setStartDate: (value: string) => form.setValue('startDate', value),
    setMode: (value: AddMemberValues['mode']) => form.setValue('mode', value),
    mode: form.watch('mode'),
    setPaidNow,
    packages,
    fee,
    endDate,
    minStartDate: addDaysISO(todayDate, -MAX_DAYS_BACK),
    maxStartDate: addDaysISO(todayDate, MAX_DAYS_AHEAD),
    duplicate,
    saveError,
    submit,
  };
}
