import {create} from 'zustand';

import {callGym} from '../api/gymApi';
import {today} from '@gym/domain/dates';
import {validateNewFee, type FeeRate, type NewFeeError, type NewFeeInput} from '@gym/domain/fees';
import type {GymPackage, NewPackageInput, PackageUpdate} from '@gym/domain/packages';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type FeesState = {
  status: LoadStatus;
  rates: FeeRate[];
  /** Every package, deleted ones included. */
  packages: GymPackage[];
  load: () => Promise<void>;
  /** Inserts a new fee row (never updates). Returns a validation error code, or null on success. */
  addFee: (input: NewFeeInput) => Promise<NewFeeError | null>;
  /** These throw the repository's typed errors. */
  addPackage: (input: NewPackageInput) => Promise<void>;
  updatePackage: (input: PackageUpdate) => Promise<void>;
  deletePackage: (id: number) => Promise<void>;
};

const readAll = async () => {
  const [packages, rates] = await Promise.all([callGym('listPackages'), callGym('listFeeRates')]);
  return {packages, rates, status: 'ready' as const};
};

export const useFeesStore = create<FeesState>((set, get) => ({
  status: 'idle',
  rates: [],
  packages: [],
  load: async () => {
    if (get().status === 'loading') return;
    set({status: 'loading'});
    try {
      set(await readAll());
    } catch {
      set({status: 'error'});
    }
  },
  addFee: async input => {
    const error = validateNewFee(input, today());
    if (error) return error;
    await callGym('insertFeeRate', input);
    set(await readAll());
    return null;
  },
  addPackage: async input => {
    await callGym('createPackage', input, today());
    set(await readAll());
  },
  updatePackage: async input => {
    await callGym('updatePackage', input);
    set(await readAll());
  },
  deletePackage: async id => {
    await callGym('deletePackage', id);
    set(await readAll());
  },
}));
