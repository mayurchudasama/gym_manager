import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import {Alert} from 'react-native';

import {App} from '../../app/App';
import {getDatabase} from '../../../test/gymDatabase';
import {insertExpense} from '../../../../server/src/gym/repositories/accountsRepository.ts';
import {createMember} from '../../../../server/src/gym/repositories/membersRepository.ts';
import {addMonthsISO, firstOfMonth, formatMonthYear, today} from '@gym/domain/dates';
import '../../localization/i18n';
import '../../../test/signedIn';

jest.setTimeout(30000);

it('adds an expense from the dashboard, edits and deletes it, and changes month', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
  const date = today();
  const lastMonth = addMonthsISO(firstOfMonth(date), -1);
  const db = await getDatabase();
  await createMember(db, {
    name: 'Kiran Solanki', mobile: '9825012345', address: null, gender: 'M', packageId: 2,
    startDate: date, paidNow: 1000, mode: 'upi', today: date,
  });
  await insertExpense(db, {category: 'rent', title: '', amount: 12000, mode: 'bank', spentOn: lastMonth});

  render(<App />);
  fireEvent.press(await screen.findByText('Add expense', {}, {timeout: 5000}));
  expect(await screen.findByText('Save expense')).toBeTruthy();
  fireEvent.press(screen.getByText('Save expense'));
  expect(await screen.findByText('Enter the amount.')).toBeTruthy();

  fireEvent.press(screen.getByText('Equipment'));
  fireEvent.changeText(screen.getByLabelText('Amount'), '3,500');
  fireEvent.changeText(screen.getByLabelText('Details (optional)'), 'Treadmill repair');
  fireEvent.press(screen.getByText('Save expense'));
  expect(await screen.findByText('−₹3,500')).toBeTruthy();
  expect(screen.queryByText('Save expense')).toBeNull();
  expect(screen.getByText('-₹2,500')).toBeTruthy(); // 1,000 in − 3,500 out
  expect(screen.getByText('UPI ₹1,000')).toBeTruthy();
  expect(screen.getByText('Due ₹500')).toBeTruthy();

  fireEvent.press(screen.getByText('Treadmill repair'));
  expect(await screen.findByText('Edit expense')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Amount'), '400');
  fireEvent.press(screen.getByText('Save expense'));
  expect(await screen.findByText('−₹400')).toBeTruthy();
  expect(screen.getByText('₹600')).toBeTruthy();

  fireEvent.press(screen.getByText('Income'));
  expect(await screen.findByText('+₹1,000')).toBeTruthy();

  // Last month: its own figures, and no "Due" (that is today's total).
  fireEvent.press(screen.getByLabelText('Previous month'));
  expect(await screen.findByText(`Net profit, ${formatMonthYear(lastMonth)}`)).toBeTruthy();
  expect(screen.getByText('No payments received in this month.')).toBeTruthy();
  expect(screen.getByText('-₹12,000')).toBeTruthy();
  expect(screen.queryByText(/^Due/)).toBeNull();

  fireEvent.press(screen.getByLabelText('Next month'));
  fireEvent.press(await screen.findByRole('tab', {name: 'Expenses'}));
  fireEvent.press(await screen.findByText('Treadmill repair'));
  fireEvent.press(await screen.findByText('Delete expense'));
  expect(await screen.findByText('No expenses in this month.')).toBeTruthy();
  await waitFor(() => expect(screen.getAllByText('₹1,000').length).toBeGreaterThan(0));
  screen.unmount();
});
