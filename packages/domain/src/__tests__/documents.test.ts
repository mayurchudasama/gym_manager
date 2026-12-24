import {csvCell, receiptHtml, reportCsv, reportHtml, type Translate} from '../documents';
import {summarizeMonth, type Expense, type Income} from '../accounts';

const t: Translate = (key, values) => (values ? `${key}(${Object.values(values).join('|')})` : key);
const income: Income[] = [
  {id: 1, memberId: 1, memberName: '=HYPERLINK("x")', packageName: null, months: 3, amount: 1500, mode: 'upi', paidOn: '2026-12-13'},
];
const expenses: Expense[] = [{id: 1, category: 'rent', title: '', amount: 2000, mode: 'bank', spentOn: '2026-12-01'}];
const report = {gymName: 'Shakti & Sons', month: '2026-12-01', income, expenses, summary: summarizeMonth(income, expenses)};

describe('documents', () => {
  it('escapes typed text in the receipt and shows the balance of that package', () => {
    const html = receiptHtml(
      {
        gymName: '<b>Gym</b>',
        today: '2026-12-18',
        member: {id: 1, name: '<script>x</script>', mobile: '9825012345', address: null, gender: 'M', joinedOn: '2026-09-15'},
        membership: {
          id: 2, memberId: 1, packageId: 1, packageName: null, months: 3, feeAmount: 1500, paid: 1000, startDate: '2026-09-15', endDate: '2026-12-14',
          status: 'active', freezeDays: 0, frozenFrom: null, frozenUntil: null,
        },
        payment: {id: 12, membershipId: 2, amount: 1000, mode: 'upi', paidOn: '2026-09-15'},
      },
      t,
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('R-12');
    expect(html).toContain('₹1,000');
    expect(html).toContain('documents.balance(18 Dec 2026)</td><td class="amount">₹500');
  });

  it('writes a CSV that Excel reads as data, not formulas', () => {
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(csvCell(-500)).toBe('-500');
    const lines = reportCsv(report, t).split('\r\n');
    expect(lines[0].startsWith('\uFEFF"documents.date"')).toBe(true);
    expect(lines[1]).toBe(
      '"2026-12-13","accounts.incomeTab","\'=HYPERLINK(""x"")","fees.package(3)","accounts.modes.upi",1500,""',
    );
    expect(lines[2]).toContain('"accounts.categories.rent","accounts.categories.rent","accounts.modes.bank","",2000');
    expect(lines[3]).toContain('1500,2000');
    expect(lines[4]).toContain('-500');
  });

  it('puts totals and rows in the PDF report', () => {
    const html = reportHtml(report, t);
    expect(html).toContain('Shakti &amp; Sons');
    expect(html).toContain('-₹500');
    expect(html).toContain('accounts.categories.rent');
  });
});
