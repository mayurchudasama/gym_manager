import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import {Alert, Linking} from 'react-native';

import {App} from '../../app/App';
import {addDaysISO, formatDateRange, formatDisplayDate, formatShortDate, membershipEndDate, today} from '@gym/domain/dates';
import '../../localization/i18n';
import '../../../test/signedIn';

jest.setTimeout(30000);

async function addKiranWithPartialPayment() {
  fireEvent.press((await screen.findAllByText('Members', {}, {timeout: 5000}))[0]);
  fireEvent.press(await screen.findByLabelText('Add member'));
  fireEvent.changeText(await screen.findByLabelText('Full name'), 'Kiran Solanki');
  fireEvent.changeText(screen.getByLabelText('Mobile number'), '9825012345');
  fireEvent.press(screen.getByLabelText('3 months, ₹1,500'));
  await waitFor(() => expect(screen.getByLabelText('Paid now').props.value).toBe('1500'));
  fireEvent.changeText(screen.getByLabelText('Paid now'), '1000');
  fireEvent.press(screen.getByText('Save member'));
  expect(await screen.findByText('Paid ₹1,000 of ₹1,500')).toBeTruthy();
}

describe('Payments, freeze and renew flow', () => {
  let openURL: jest.SpyInstance;

  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    // Press the confirming (last) button of any Alert.
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.[buttons.length - 1]?.onPress?.();
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('collects a due, freezes and resumes, then renews with the remaining due', async () => {
    render(<App />);
    await addKiranWithPartialPayment();
    const start = today();
    const end = membershipEndDate(start, 3);

    // Collect due: more than owed is refused; a part payment leaves the rest due.
    fireEvent.press(screen.getByText('Collect due'));
    expect(await screen.findByText(/^Total due/)).toBeTruthy();
    expect(screen.getByLabelText('Amount received').props.value).toBe('500');
    fireEvent.changeText(screen.getByLabelText('Amount received'), '600');
    fireEvent.press(screen.getByText('Save payment'));
    expect(await screen.findByText("Amount can't be more than the total due.")).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Amount received'), '200');
    fireEvent.press(screen.getByLabelText('Send receipt on WhatsApp')); // untick: no WhatsApp
    fireEvent.press(screen.getByText('Save payment'));
    expect(await screen.findByText('Paid ₹1,200 of ₹1,500')).toBeTruthy();
    expect(screen.getAllByText('₹300 due').length).toBeGreaterThan(0);
    expect(openURL).not.toHaveBeenCalled();

    // Freeze for 7 days: end date moves out by 7 days, pill shows until when.
    fireEvent.press(screen.getByText('Freeze'));
    expect(await screen.findByText('Freeze for')).toBeTruthy();
    expect(screen.getByText(formatDisplayDate(addDaysISO(end, 7)))).toBeTruthy();
    fireEvent.press(screen.getByText('Freeze 7 days'));
    expect(await screen.findByText(`Frozen till ${formatShortDate(addDaysISO(start, 6), start)}`)).toBeTruthy();
    expect(screen.getByText(formatDisplayDate(addDaysISO(end, 7)))).toBeTruthy();
    expect(screen.getByText('Extended by 7 frozen days')).toBeTruthy();
    expect(screen.queryByText('Freeze')).toBeNull();

    // Resume on the first day cancels the freeze.
    fireEvent.press(screen.getByText('Resume'));
    expect(await screen.findByText('Freeze')).toBeTruthy();
    expect(screen.getByText(formatDisplayDate(end))).toBeTruthy();
    expect(screen.queryByText(/Extended by/)).toBeNull();

    // Renew: starts the day after the current end; previous due is added.
    fireEvent.press(screen.getByText('Renew package'));
    expect(await screen.findByText('Kiran Solanki · Male')).toBeTruthy();
    expect(screen.getByText(formatDisplayDate(end))).toBeTruthy();
    const next = addDaysISO(end, 1);
    expect(screen.getByText(formatDateRange(next, membershipEndDate(next, 3)))).toBeTruthy();
    expect(screen.getByText('₹300')).toBeTruthy();
    expect(screen.getByText('₹1,800')).toBeTruthy();
    expect(screen.getByLabelText('Amount received').props.value).toBe('1800');

    fireEvent.press(screen.getByLabelText('1 month, ₹600'));
    await waitFor(() => expect(screen.getByLabelText('Amount received').props.value).toBe('900'));
    fireEvent.press(screen.getByText('UPI'));
    fireEvent.press(screen.getByText('Renew & save payment'));

    // Back on the member: no dues left, two packages in history, receipt sent on WhatsApp.
    expect(await screen.findByText('Package history')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Collect due')).toBeNull());
    expect(screen.getByText(formatDateRange(next, membershipEndDate(next, 1)))).toBeTruthy();
    expect(openURL).toHaveBeenCalledTimes(1);
    const url = String(openURL.mock.calls[0][0]);
    expect(url.startsWith('https://wa.me/919825012345?text=')).toBe(true);
    const text = decodeURIComponent(url.split('?text=')[1]);
    expect(text).toContain('Namaste Kiran Solanki,');
    expect(text).toContain('Received ₹900 by UPI');
    expect(text).toContain('No dues pending.');

    screen.unmount();
  });
});
