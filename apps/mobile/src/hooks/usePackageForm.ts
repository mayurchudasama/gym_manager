import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm, type Resolver} from 'react-hook-form';

import {DuplicatePackageError, LastPackageError} from '@gym/domain/gymErrors';
import {parseRupees} from '@gym/domain/money';
import {useFeesStore} from '../store/fees.store';
import {addPackageSchema, editPackageSchema, type PackageValues} from '../validation/package';
import type {PackageRow} from './usePackages';

/** Add package (row = null) or edit / delete one. Fees of an existing package change through the Edit fee sheet. */
export function usePackageForm(row: PackageRow | null, onDone: () => void) {
  const {addPackage, updatePackage, deletePackage} = useFeesStore();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const form = useForm<PackageValues>({
    // The edit form has no fee fields, so they stay empty and are not checked.
    resolver: (row ? zodResolver(editPackageSchema) : zodResolver(addPackageSchema)) as Resolver<PackageValues>,
    defaultValues: {name: row?.packageName ?? '', months: row ? String(row.months) : '', maleFee: '', femaleFee: ''},
    mode: 'onSubmit',
  });

  const submit = form.handleSubmit(async values => {
    setSaveError(null);
    const details = {name: values.name, months: Number(values.months)};
    try {
      if (row) await updatePackage({id: row.id, ...details});
      else await addPackage({...details, fees: {M: parseRupees(values.maleFee) ?? 0, F: parseRupees(values.femaleFee) ?? 0}});
      onDone();
    } catch (error) {
      setSaveError(error instanceof DuplicatePackageError ? 'packages.errors.duplicate' : 'packages.errors.saveFailed');
    }
  });

  const remove = async () => {
    if (!row) return;
    setSaveError(null);
    setDeleting(true);
    try {
      await deletePackage(row.id);
      onDone();
    } catch (error) {
      setSaveError(error instanceof LastPackageError ? 'packages.errors.last' : 'packages.errors.deleteFailed');
      setDeleting(false);
    }
  };

  return {control: form.control, errors: form.formState.errors, busy: form.formState.isSubmitting || deleting, saveError, submit, remove};
}
