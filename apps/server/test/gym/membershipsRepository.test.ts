import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {insertFeeRate, seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {createMember, getMemberDetail} from '../../src/gym/repositories/membersRepository.ts';
import {collectPayment, freezeMembership, renewMembership, resumeMembership} from '../../src/gym/repositories/membershipsRepository.ts';
import {FreezeNotAllowedError, MemberNotFoundError, PaymentExceedsDueError} from '@gym/domain/gymErrors';
import type {NewMemberInput} from '@gym/domain/gymCalls';
import {expect} from '../expect.ts';

async function setup() {
  const db = createGymDatabase();
  await seedDefaultFees(db, '2026-01-01');
  return db;
}

// Kiran: 3 months from 15 Sep (ends 14 Dec), ₹1,500 fee, ₹1,000 paid → ₹500 due.
const kiran: NewMemberInput = {
  name: 'Kiran Solanki',
  mobile: '9825012345',
  address: null,
  gender: 'M',
  packageId: 2,
  startDate: '2026-09-15',
  paidNow: 1000,
  mode: 'upi',
  today: '2026-09-15',
};

async function paidPerMembership(db: Awaited<ReturnType<typeof setup>>, memberId: number) {
  const detail = await getMemberDetail(db, memberId);
  return detail?.memberships.map(m => ({start: m.startDate, end: m.endDate, fee: m.feeAmount, paid: m.paid}));
}

describe('renewMembership', () => {
  it('starts the day after the current package and clears the old due first (mockup numbers)', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    const result = await renewMembership(db, {memberId: id, packageId: 2, received: 2000, mode: 'upi', today: '2026-12-14'});

    expect(result).toMatchObject({startDate: '2026-12-15', endDate: '2027-03-14', feeAmount: 1500, dueAfter: 0});
    expect(await paidPerMembership(db, id)).toEqual([
      {start: '2026-12-15', end: '2027-03-14', fee: 1500, paid: 1500},
      {start: '2026-09-15', end: '2026-12-14', fee: 1500, paid: 1500},
    ]);
    const detail = await getMemberDetail(db, id);
    expect(detail?.payments.filter(p => p.paidOn === '2026-12-14').map(p => p.amount).sort()).toEqual([1500, 500]);
  });

  it('a partial payment goes to the older due, the rest stays due on the new package', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    const result = await renewMembership(db, {memberId: id, packageId: 1, received: 700, mode: 'cash', today: '2026-12-10'});
    expect(result.dueAfter).toBe(400); // 500 + 600 − 700
    expect(await paidPerMembership(db, id)).toEqual([
      {start: '2026-12-15', end: '2027-01-14', fee: 600, paid: 200},
      {start: '2026-09-15', end: '2026-12-14', fee: 1500, paid: 1500},
    ]);
  });

  it('starts today when the package has already ended', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    const result = await renewMembership(db, {memberId: id, packageId: 1, received: 0, mode: 'cash', today: '2027-01-20'});
    expect(result).toMatchObject({startDate: '2027-01-20', endDate: '2027-02-19', dueAfter: 1100});
  });

  it('copies the fee in effect on the start date, not today (business rules 1 + 2)', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await insertFeeRate(db, {gender: 'M', packageId: 2, amount: 1800, effectiveFrom: '2026-12-15'});
    const result = await renewMembership(db, {memberId: id, packageId: 2, received: 0, mode: 'cash', today: '2026-12-10'});
    expect(result.feeAmount).toBe(1800);
    // The running package keeps its snapshot.
    expect((await paidPerMembership(db, id))?.[1]?.fee).toBe(1500);
  });

  it('rejects more than the total payable and saves nothing', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await expect(
      renewMembership(db, {memberId: id, packageId: 2, received: 2001, mode: 'cash', today: '2026-12-14'}),
    ).rejects.toMatchObject({name: 'PaymentExceedsDueError', maxAmount: 2000});
    expect(await paidPerMembership(db, id)).toHaveLength(1);
  });

  it('rejects an unknown member', async () => {
    const db = await setup();
    await expect(
      renewMembership(db, {memberId: 99, packageId: 1, received: 0, mode: 'cash', today: '2026-12-14'}),
    ).rejects.toBeInstanceOf(MemberNotFoundError);
  });
});

describe('collectPayment', () => {
  it('pays the oldest due first and returns what is left', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await renewMembership(db, {memberId: id, packageId: 1, received: 0, mode: 'cash', today: '2026-12-10'});
    expect(await collectPayment(db, {memberId: id, amount: 800, mode: 'cash', today: '2026-12-18'})).toBe(300);
    expect(await paidPerMembership(db, id)).toEqual([
      {start: '2026-12-15', end: '2027-01-14', fee: 600, paid: 300},
      {start: '2026-09-15', end: '2026-12-14', fee: 1500, paid: 1500},
    ]);
  });

  it('rejects more than the total due', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await expect(collectPayment(db, {memberId: id, amount: 501, mode: 'cash', today: '2026-12-18'})).rejects.toBeInstanceOf(
      PaymentExceedsDueError,
    );
    const detail = await getMemberDetail(db, id);
    expect(detail?.payments).toHaveLength(1);
  });
});

describe('freeze and resume', () => {
  it('extends the running package and moves a package renewed in advance', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await renewMembership(db, {memberId: id, packageId: 1, received: 0, mode: 'cash', today: '2026-12-01'});

    expect(await freezeMembership(db, {memberId: id, days: 10, today: '2026-12-01'})).toBe('2026-12-24');
    const detail = await getMemberDetail(db, id);
    expect(detail?.memberships.map(m => [m.startDate, m.endDate, m.freezeDays, m.frozenFrom, m.frozenUntil])).toEqual([
      ['2026-12-25', '2027-01-24', 0, null, null],
      ['2026-09-15', '2026-12-24', 10, '2026-12-01', '2026-12-10'],
    ]);
    // A second freeze while paused is refused.
    await expect(freezeMembership(db, {memberId: id, days: 5, today: '2026-12-05'})).rejects.toBeInstanceOf(
      FreezeNotAllowedError,
    );
  });

  it('resuming early takes the unused days back off both packages', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await renewMembership(db, {memberId: id, packageId: 1, received: 0, mode: 'cash', today: '2026-12-01'});
    await freezeMembership(db, {memberId: id, days: 10, today: '2026-12-01'});

    expect(await resumeMembership(db, {memberId: id, today: '2026-12-04'})).toBe('2026-12-17'); // 7 unused days
    const detail = await getMemberDetail(db, id);
    expect(detail?.memberships.map(m => [m.startDate, m.endDate, m.freezeDays, m.frozenFrom, m.frozenUntil])).toEqual([
      ['2026-12-18', '2027-01-17', 0, null, null],
      ['2026-09-15', '2026-12-17', 3, '2026-12-01', '2026-12-03'],
    ]);
  });

  it('refuses to freeze an ended package or resume one that is not paused', async () => {
    const db = await setup();
    const id = await createMember(db, kiran);
    await expect(freezeMembership(db, {memberId: id, days: 7, today: '2027-01-01'})).rejects.toBeInstanceOf(
      FreezeNotAllowedError,
    );
    await expect(resumeMembership(db, {memberId: id, today: '2026-12-01'})).rejects.toBeInstanceOf(FreezeNotAllowedError);
  });
});
