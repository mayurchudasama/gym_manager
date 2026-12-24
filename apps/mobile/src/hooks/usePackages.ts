import {useEffect, useMemo, useState} from 'react';

import {today, type ISODate} from '@gym/domain/dates';
import {findApplicableRate, findUpcomingRate, perMonth, type FeeRate, type Gender} from '@gym/domain/fees';
import type {GymPackage} from '@gym/domain/packages';
import {useFeesStore} from '../store/fees.store';

export type PackageFee = {
  amount: number;
  perMonth: number;
  since: ISODate;
  upcoming: {amount: number; from: ISODate} | null;
};
export type PackageRow = {id: number; months: number; packageName: string | null; fees: Record<Gender, PackageFee | null>};

/** What is open on top of the list. */
type Sheet = {kind: 'add'} | {kind: 'edit'; id: number} | {kind: 'fee'; id: number; gender: Gender};

function feeFor(rates: readonly FeeRate[], item: GymPackage, gender: Gender, date: ISODate): PackageFee | null {
  const current = findApplicableRate(rates, gender, item.id, date);
  if (!current) return null;
  const next = findUpcomingRate(rates, gender, item.id, date);
  return {
    amount: current.amount,
    perMonth: perMonth(current.amount, item.months),
    since: current.effectiveFrom,
    upcoming: next ? {amount: next.amount, from: next.effectiveFrom} : null,
  };
}

export function usePackages() {
  const {status, rates, packages, load} = useFeesStore();
  const [sheet, setSheet] = useState<Sheet | null>(null);

  useEffect(() => {
    if (status === 'idle') void load();
  }, [status, load]);

  const rows = useMemo<PackageRow[]>(() => {
    const date = today();
    return packages
      .filter(item => item.isActive)
      .map(item => ({
        id: item.id,
        months: item.months,
        packageName: item.name,
        fees: {M: feeFor(rates, item, 'M', date), F: feeFor(rates, item, 'F', date)},
      }));
  }, [packages, rates]);

  const openRow = sheet && sheet.kind !== 'add' ? rows.find(row => row.id === sheet.id) ?? null : null;
  const fee = sheet?.kind === 'fee' ? openRow?.fees[sheet.gender] : null;

  return {
    status,
    retry: load,
    rows,
    adding: sheet?.kind === 'add',
    editingRow: sheet?.kind === 'edit' ? openRow : null,
    editingFee: sheet?.kind === 'fee' && openRow && fee ? {row: openRow, gender: sheet.gender, fee} : null,
    openAdd: () => setSheet({kind: 'add'}),
    openEdit: (id: number) => setSheet({kind: 'edit', id}),
    openFee: (id: number, gender: Gender) => setSheet({kind: 'fee', id, gender}),
    closeSheet: () => setSheet(null),
  };
}
