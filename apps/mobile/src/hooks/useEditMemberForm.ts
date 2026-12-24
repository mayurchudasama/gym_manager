import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';

import {DuplicateMobileError} from '@gym/domain/gymErrors';
import type {Gender} from '@gym/domain/fees';
import {normalizeMobile, type Member} from '@gym/domain/members';
import {useMembersStore} from '../store/members.store';
import {editMemberSchema, type EditMemberValues} from '../validation/addMember';

export function useEditMemberForm(member: Member, onSaved: () => void) {
  const update = useMembersStore(state => state.update);
  const [duplicateName, setDuplicateName] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const form = useForm<EditMemberValues>({
    resolver: zodResolver(editMemberSchema),
    defaultValues: {name: member.name, mobile: member.mobile, address: member.address ?? '', gender: member.gender},
    mode: 'onSubmit',
  });

  const submit = form.handleSubmit(async values => {
    setDuplicateName(null);
    setSaveError(null);
    const mobile = normalizeMobile(values.mobile);
    if (!mobile) {
      form.setError('mobile', {message: 'members.add.errors.mobileInvalid'});
      return;
    }
    try {
      await update({...values, mobile, id: member.id});
      onSaved();
    } catch (error) {
      if (error instanceof DuplicateMobileError) setDuplicateName(error.existingName);
      else setSaveError('members.add.errors.saveFailed');
    }
  });

  return {
    control: form.control,
    errors: form.formState.errors,
    isSubmitting: form.formState.isSubmitting,
    gender: form.watch('gender'),
    setGender: (value: Gender) => form.setValue('gender', value),
    duplicateName,
    saveError,
    submit,
  };
}
