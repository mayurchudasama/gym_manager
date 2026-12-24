import {describe, it} from 'node:test';

import {createGymDatabase} from '../node-sqlite.ts';
import {summarizeMonth, type ExpenseInput} from '@gym/domain/accounts';
import {deleteExpense, insertExpense, listExpenses, listIncome, updateExpense} from '../../src/gym/repositories/accountsRepository.ts';
import {seedDefaultFees} from '../../src/gym/repositories/feeRatesRepository.ts';
import {createMember} from '../../src/gym/repositories/membersRepository.ts';
import {collectPayment} from '../../src/gym/repositories/membershipsRepository.ts';
import {expect} from '../expect.ts';

async function setup() {
  const db = createGymDatabase();
  await seedDefaultFees(db, '2026-01-01');
  return db;
}
const rent: ExpenseInput = {category: 'rent', title: '', amount: 12000, mode: 'bank', spentOn: '2026-12-01'};

describe('accounts', () => {
  it('keeps income and expenses inside their own month, newest first', async () => {
    const db = await setup();
    const id = await createMember(db, {
      name: 'Rahul Patel', mobile: '9825000001', address: null, gender: 'M', packageId: 4,
      startDate: '2026-11-30', paidNow: 2000, mode: 'cash', today: '2026-11-30',
    });
    await collectPayment(db, {memberId: id, amount: 1000, mode: 'upi', today: '2026-12-01'});
    await collectPayment(db, {memberId: id, amount: 500, mode: 'cash', today: '2026-12-31'});
    await collectPayment(db, {memberId: id, amount: 700, mode: 'cash', today: '2027-01-01'});
    await insertExpense(db, rent);
    await insertExpense(db, {...rent, category: 'equipment', title: ' Treadmill repair ', amount: 3500, spentOn: '2026-12-31'});
    await insertExpense(db, {...rent, spentOn: '2027-01-01'});

    const income = await listIncome(db, '2026-12-15');
    const expenses = await listExpenses(db, '2026-12-15');
    expect(income.map(r => [r.memberName, r.months, r.amount, r.mode, r.paidOn])).toEqual([
      ['Rahul Patel', 12, 500, 'cash', '2026-12-31'],
      ['Rahul Patel', 12, 1000, 'upi', '2026-12-01'],
    ]);
    expect(expenses.map(r => [r.title, r.amount])).toEqual([['Treadmill repair', 3500], ['', 12000]]);
    expect(summarizeMonth(income, expenses)).toEqual({collection: 1500, cash: 500, upi: 1000, expenses: 15500, profit: -14000});
  });

  it('edits and deletes only the chosen expense', async () => {
    const db = await setup();
    const first = await insertExpense(db, rent);
    const second = await insertExpense(db, {...rent, category: 'cleaning', amount: 1800});
    await updateExpense(db, first, {...rent, amount: 13000});
    await deleteExpense(db, second);
    expect(await listExpenses(db, '2026-12-01')).toEqual([{...rent, id: first, amount: 13000}]);
  });

  it('refuses zero, negative and fractional amounts', async () => {
    const db = await setup();
    for (const amount of [0, -5, 10.5]) await expect(insertExpense(db, {...rent, amount})).rejects.toThrow(RangeError);
  });
});
