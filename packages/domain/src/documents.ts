import type {Expense, Income, MonthSummary} from './accounts';
import {formatDateRange, formatDisplayDate, formatMonthYear, type ISODate} from './dates';
import {formatMobile, membershipDue, type Member, type Membership, type Payment} from './members';
import {formatRupees} from './money';
import {packageLabel} from './packages';

/** i18next's `t`, passed in so these builders stay free of React and native code. */
export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** Names, notes and the gym name are typed by people: never put them into HTML unescaped. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function page(title: string, body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
body{font-family:-apple-system,Roboto,"Noto Sans Gujarati",sans-serif;color:#14161A;font-size:13px;margin:32px}
h1{font-size:24px;margin:0}h2{font-size:16px;margin:24px 0 8px}.muted{color:#5B6170;margin:4px 0 0}
table{width:100%;border-collapse:collapse}td,th{padding:8px 4px;border-bottom:1px solid #D5D8DE;text-align:left;vertical-align:top}
th{color:#5B6170;font-weight:600}td.amount,th.amount{text-align:right;white-space:nowrap}tr{page-break-inside:avoid}
.total td{font-weight:700;font-size:16px}</style></head><body>${body}</body></html>`;
}

const pair = (label: string, value: string) => `<tr><td>${escapeHtml(label)}</td><td class="amount">${escapeHtml(value)}</td></tr>`;

export function receiptNumber(payment: Pick<Payment, 'id'>): string {
  return `R-${payment.id}`;
}

export type ReceiptData = {
  gymName: string | null;
  member: Member;
  membership: Membership;
  payment: Payment;
  /** The balance line is as of this day: later payments may already be counted. */
  today: ISODate;
};

export function receiptHtml({gymName, member, membership, payment, today}: ReceiptData, t: Translate): string {
  const heading = gymName ?? t('app.name');
  return page(
    receiptNumber(payment),
    `<h1>${escapeHtml(heading)}</h1><p class="muted">${escapeHtml(
      t('documents.receiptTitle', {number: receiptNumber(payment), date: formatDisplayDate(payment.paidOn)}),
    )}</p><h2>${escapeHtml(member.name)}</h2><p class="muted">+91 ${escapeHtml(formatMobile(member.mobile))}</p><h2></h2><table>` +
      pair(t('documents.package'), packageLabel(t, membership)) +
      pair(t('documents.period'), formatDateRange(membership.startDate, membership.endDate)) +
      pair(t('documents.mode'), t(`accounts.modes.${payment.mode}`)) +
      `<tr class="total"><td>${escapeHtml(t('documents.received'))}</td><td class="amount">${formatRupees(payment.amount)}</td></tr>` +
      pair(t('documents.fee'), formatRupees(membership.feeAmount)) +
      pair(t('documents.balance', {date: formatDisplayDate(today)}), formatRupees(membershipDue(membership))) +
      `</table><p class="muted" style="margin-top:24px">${escapeHtml(t('receipt.thanks'))}</p>`,
  );
}

export type ReportData = {
  gymName: string | null;
  month: ISODate;
  summary: MonthSummary;
  income: readonly Income[];
  expenses: readonly Expense[];
};

const expenseName = (expense: Expense, t: Translate) => expense.title || t(`accounts.categories.${expense.category}`);

export function reportHtml({gymName, month, summary, income, expenses}: ReportData, t: Translate): string {
  const head = (...labels: string[]) =>
    `<tr>${labels.map((l, i) => `<th${i === labels.length - 1 ? ' class="amount"' : ''}>${escapeHtml(l)}</th>`).join('')}</tr>`;
  const row = (...cells: string[]) =>
    `<tr>${cells.map((c, i) => `<td${i === cells.length - 1 ? ' class="amount"' : ''}>${escapeHtml(c)}</td>`).join('')}</tr>`;
  const none = `<p class="muted">–</p>`;
  return page(
    formatMonthYear(month),
    `<h1>${escapeHtml(gymName ?? t('app.name'))}</h1><p class="muted">${escapeHtml(
      t('documents.reportTitle', {month: formatMonthYear(month)}),
    )}</p><h2></h2><table>` +
      pair(t('accounts.collection'), formatRupees(summary.collection)) +
      pair(t('accounts.modes.cash'), formatRupees(summary.cash)) +
      pair(t('accounts.modes.upi'), formatRupees(summary.upi)) +
      pair(t('accounts.expensesTotal'), formatRupees(summary.expenses)) +
      `<tr class="total"><td>${escapeHtml(t('documents.profit'))}</td><td class="amount">${formatRupees(summary.profit)}</td></tr></table>` +
      `<h2>${escapeHtml(t('accounts.incomeTab'))}</h2>` +
      (income.length === 0
        ? none
        : `<table>${head(t('documents.date'), t('documents.name'), t('documents.package'), t('documents.mode'), t('documents.amount'))}${income
            .map(r =>
              row(
                formatDisplayDate(r.paidOn),
                r.memberName,
                packageLabel(t, r),
                t(`accounts.modes.${r.mode}`),
                formatRupees(r.amount),
              ),
            )
            .join('')}</table>`) +
      `<h2>${escapeHtml(t('accounts.expensesTab'))}</h2>` +
      (expenses.length === 0
        ? none
        : `<table>${head(t('documents.date'), t('documents.name'), t('documents.category'), t('documents.mode'), t('documents.amount'))}${expenses
            .map(r =>
              row(
                formatDisplayDate(r.spentOn),
                expenseName(r, t),
                t(`accounts.categories.${r.category}`),
                t(`accounts.modes.${r.mode}`),
                formatRupees(r.amount),
              ),
            )
            .join('')}</table>`),
  );
}

/** Quoted CSV cell. Text that a spreadsheet would run as a formula gets a leading apostrophe. */
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** One row per payment or expense, then totals. Starts with a BOM so Excel reads Gujarati and ₹ correctly. */
export function reportCsv({summary, income, expenses}: ReportData, t: Translate): string {
  const rows: (string | number)[][] = [
    [
      t('documents.date'),
      t('documents.type'),
      t('documents.name'),
      t('documents.detail'),
      t('documents.mode'),
      t('accounts.incomeTab'),
      t('accounts.expensesTab'),
    ],
    ...income.map(r => [
      r.paidOn,
      t('accounts.incomeTab'),
      r.memberName,
      packageLabel(t, r),
      t(`accounts.modes.${r.mode}`),
      r.amount,
      '',
    ]),
    ...expenses.map(r => [
      r.spentOn,
      t('accounts.expensesTab'),
      expenseName(r, t),
      t(`accounts.categories.${r.category}`),
      t(`accounts.modes.${r.mode}`),
      '',
      r.amount,
    ]),
    ['', t('documents.total'), '', '', '', summary.collection, summary.expenses],
    ['', t('documents.profit'), '', '', '', summary.profit, ''],
  ];
  return `\uFEFF${rows.map(cells => cells.map(csvCell).join(',')).join('\r\n')}\r\n`;
}
