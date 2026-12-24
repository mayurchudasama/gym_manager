import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {insertFeeRate, seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {createMember, getMemberDetail, listMembersWithMemberships} from '../../src/gym/repositories/membersRepository.ts';
import {DuplicateMobileError, PaymentExceedsFeeError} from '@gym/domain/gymErrors';
import type {NewMemberInput} from '@gym/domain/gymCalls';
import {expect} from '../expect.ts';

async function setup() {
  const db = createGymDatabase();
  await seedDefaultFees(db, '2026-12-01');
  return db;
}

const base: NewMemberInput = {
  name: ' Kiran Solanki ',
  mobile: '9825012345',
  address: 'Joshipura, Junagadh',
  gender: 'M',
  packageId: 2,
  startDate: '2026-12-14',
  paidNow: 1000,
  mode: 'upi',
  today: '2026-12-14',
};

describe('createMember', () => {
  it('stores member, membership with a fee snapshot and the first payment', async () => {
    const db = await setup();
    const id = await createMember(db, base);
    const detail = await getMemberDetail(db, id);
    expect(detail?.member).toMatchObject({name: 'Kiran Solanki', mobile: '9825012345', gender: 'M', joinedOn: '2026-12-14'});
    expect(detail?.memberships).toHaveLength(1);
    expect(detail?.memberships[0]).toMatchObject({packageId: 2, packageName: null, months: 3, feeAmount: 1500, startDate: '2026-12-14', endDate: '2027-03-13', paid: 1000});
    expect(detail?.payments).toEqual([{id: expect.any(Number), membershipId: detail?.memberships[0]?.id, amount: 1000, mode: 'upi', paidOn: '2026-12-14'}]);
  });

  it('keeps the snapshot fee after the fee table changes (business rule 1)', async () => {
    const db = await setup();
    const id = await createMember(db, base);
    await insertFeeRate(db, {gender: 'M', packageId: 2, amount: 1800, effectiveFrom: '2026-12-15'});
    const detail = await getMemberDetail(db, id);
    expect(detail?.memberships[0]?.feeAmount).toBe(1500);
  });

  it('uses the rate in effect on a future start date', async () => {
    const db = await setup();
    await insertFeeRate(db, {gender: 'M', packageId: 2, amount: 1800, effectiveFrom: '2027-01-01'});
    const id = await createMember(db, {...base, startDate: '2027-01-05', paidNow: 0});
    const detail = await getMemberDetail(db, id);
    expect(detail?.memberships[0]?.feeAmount).toBe(1800);
    expect(detail?.payments).toEqual([]);
  });

  it('records an old ledger payment on its start date', async () => {
    const db = await setup();
    const id = await createMember(db, {...base, startDate: '2026-10-01'});
    const detail = await getMemberDetail(db, id);
    expect(detail?.payments[0]?.paidOn).toBe('2026-10-01');
    expect(detail?.memberships[0]?.feeAmount).toBe(1500);
  });

  it('rejects a mobile number that is already registered', async () => {
    const db = await setup();
    await createMember(db, base);
    await expect(createMember(db, {...base, name: 'Someone Else'})).rejects.toBeInstanceOf(DuplicateMobileError);
    expect(await listMembersWithMemberships(db)).toHaveLength(1);
  });

  it('rejects paying more than the fee and leaves nothing behind', async () => {
    const db = await setup();
    await expect(createMember(db, {...base, paidNow: 1501})).rejects.toBeInstanceOf(PaymentExceedsFeeError);
    expect(await listMembersWithMemberships(db)).toHaveLength(0);
  });
});

describe('listMembersWithMemberships', () => {
  it('groups memberships with their paid totals per member', async () => {
    const db = await setup();
    await createMember(db, base);
    await createMember(db, {...base, name: 'Pooja Joshi', mobile: '9909945678', gender: 'F', packageId: 1, paidNow: 700});
    const list = await listMembersWithMemberships(db);
    expect(list.map(item => item.member.name)).toEqual(['Kiran Solanki', 'Pooja Joshi']);
    expect(list[1]?.memberships[0]).toMatchObject({feeAmount: 700, paid: 700});
  });

  it('returns null for an unknown member', async () => {
    const db = await setup();
    expect(await getMemberDetail(db, 999)).toBeNull();
  });
});
