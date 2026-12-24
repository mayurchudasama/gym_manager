import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {packageOptions} from '@gym/domain/members';
import {listFeeRates, seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {createMember, getMemberDetail} from '../../src/gym/repositories/membersRepository.ts';
import {renewMembership} from '../../src/gym/repositories/membershipsRepository.ts';
import {createPackage, deletePackage, listPackages, updatePackage} from '../../src/gym/repositories/packagesRepository.ts';
import {DuplicatePackageError, LastPackageError, NoFeeRateError} from '@gym/domain/gymErrors';
import {expect} from '../expect.ts';

const DATE = '2026-12-18';

async function seeded() {
  const db = createGymDatabase();
  await seedDefaultFees(db, '2026-12-01');
  return db;
}
const options = async (db: Awaited<ReturnType<typeof seeded>>) =>
  packageOptions(await listPackages(db), await listFeeRates(db), 'M', DATE).map(o => [o.months, o.packageName, o.amount]);
const member = {name: 'Kiran', mobile: '9825012345', address: null, gender: 'M' as const, startDate: DATE, paidNow: 0, mode: 'cash' as const, today: DATE};

describe('packages repository', () => {
  it('adds a package that can be sold straight away, also to a member who started earlier', async () => {
    const db = await seeded();
    const id = await createPackage(db, {name: ' Cardio ', months: 2, fees: {M: 1300, F: 1500}}, DATE);
    expect(await options(db)).toEqual([[1, null, 600], [2, 'Cardio', 1300], [3, null, 1500], [6, null, 2800], [12, null, 5200]]);
    const memberId = await createMember(db, {...member, packageId: id, startDate: '2026-12-10'});
    expect((await getMemberDetail(db, memberId))?.memberships[0]).toMatchObject({packageName: 'Cardio', months: 2, feeAmount: 1300, endDate: '2027-02-09'});
  });

  it('allows the same length under another name, but not an exact copy', async () => {
    const db = await seeded();
    const fees = {M: 2000, F: 2000};
    await createPackage(db, {name: 'Cardio', months: 3, fees}, DATE);
    await expect(createPackage(db, {name: 'cardio', months: 3, fees}, DATE)).rejects.toThrow(DuplicatePackageError);
    await expect(createPackage(db, {name: '', months: 3, fees}, DATE)).rejects.toThrow(DuplicatePackageError);
    await expect(updatePackage(db, {id: 1, name: 'Cardio', months: 3})).rejects.toThrow(DuplicatePackageError);
    await expect(createPackage(db, {name: 'Long', months: 37, fees}, DATE)).rejects.toThrow(RangeError);
    expect(await listPackages(db)).toHaveLength(5);
  });

  it('keeps the name, length and fee of packages already sold when one is edited', async () => {
    const db = await seeded();
    const id = await createMember(db, {...member, packageId: 2});
    await updatePackage(db, {id: 2, name: 'Saver', months: 4});
    expect((await getMemberDetail(db, id))?.memberships[0]).toMatchObject({packageName: null, months: 3, feeAmount: 1500, endDate: '2027-03-17'});
    const renewed = await renewMembership(db, {memberId: id, packageId: 2, received: 0, mode: 'cash', today: '2027-03-18'});
    expect(renewed).toMatchObject({startDate: '2027-03-18', endDate: '2027-07-17', feeAmount: 1500});
  });

  it('takes a deleted package off sale but keeps members and fee history; it can be added again', async () => {
    const db = await seeded();
    const id = await createMember(db, {...member, packageId: 1});
    await deletePackage(db, 1);
    expect((await options(db)).map(o => o[0])).toEqual([3, 6, 12]);
    expect((await getMemberDetail(db, id))?.memberships[0]).toMatchObject({months: 1, feeAmount: 600});
    expect(await listFeeRates(db)).toHaveLength(8);
    await expect(createMember(db, {...member, mobile: '9825099999', packageId: 1})).rejects.toThrow(NoFeeRateError);
    await expect(renewMembership(db, {memberId: id, packageId: 1, received: 0, mode: 'cash', today: DATE})).rejects.toThrow(NoFeeRateError);
    await createPackage(db, {name: null, months: 1, fees: {M: 650, F: 750}}, DATE);
    expect((await options(db))[0]).toEqual([1, null, 650]);
  });

  it('never deletes the last package and does not bring back defaults', async () => {
    const db = await seeded();
    for (const id of [1, 2, 3]) await deletePackage(db, id);
    await expect(deletePackage(db, 4)).rejects.toThrow(LastPackageError);
    expect(await seedDefaultFees(db, DATE)).toBe(false);
    expect(await options(db)).toEqual([[12, null, 5200]]);
  });
});
