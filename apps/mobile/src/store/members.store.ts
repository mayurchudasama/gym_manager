import {create} from 'zustand';

import {callGym} from '../api/gymApi';
import type {CollectInput, MemberUpdate, MemberWithMemberships, NewMemberInput, RenewInput, RenewResult} from '@gym/domain/gymCalls';
import type {ISODate} from '@gym/domain/dates';

type MembersState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  items: MemberWithMemberships[];
  load: () => Promise<void>;
  /** Saves a new member and refreshes the list. Throws the repository's typed errors. */
  add: (input: NewMemberInput) => Promise<number>;
  update: (input: MemberUpdate) => Promise<void>;
  renew: (input: RenewInput) => Promise<RenewResult>;
  /** Returns the due left after the payment. */
  collect: (input: CollectInput) => Promise<number>;
  /** Return the package's new end date. */
  freeze: (input: {memberId: number; days: number; today: ISODate}) => Promise<ISODate>;
  resume: (input: {memberId: number; today: ISODate}) => Promise<ISODate>;
};

/** Runs a write on the server, then refreshes the list so Members shows the change straight away. */
async function writeAndRefresh<T>(set: (partial: Partial<MembersState>) => void, write: () => Promise<T>): Promise<T> {
  const result = await write();
  set({items: await callGym('listMembersWithMemberships'), status: 'ready'});
  return result;
}

export const useMembersStore = create<MembersState>((set, get) => ({
  status: 'idle',
  items: [],
  load: async () => {
    if (get().status === 'loading') return;
    set(state => ({status: state.status === 'ready' ? 'ready' : 'loading'}));
    try {
      set({items: await callGym('listMembersWithMemberships'), status: 'ready'});
    } catch {
      set({status: 'error'});
    }
  },
  add: input => writeAndRefresh(set, () => callGym('createMember', input)),
  update: input => writeAndRefresh(set, () => callGym('updateMember', input)),
  renew: input => writeAndRefresh(set, () => callGym('renewMembership', input)),
  collect: input => writeAndRefresh(set, () => callGym('collectPayment', input)),
  freeze: input => writeAndRefresh(set, () => callGym('freezeMembership', input)),
  resume: input => writeAndRefresh(set, () => callGym('resumeMembership', input)),
}));
