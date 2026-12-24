import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {App} from '../../app/App';
import {formatDisplayDate, membershipEndDate, today} from '@gym/domain/dates';
import '../../localization/i18n';
import '../../../test/signedIn';

jest.setTimeout(30000);

async function openAddMember() {
  fireEvent.press(screen.getByLabelText('Add member'));
  expect(await screen.findByText('Full name')).toBeTruthy();
}

describe('Members flow', () => {
  it('adds a member with a partial payment and shows dues in detail and list', async () => {
    render(<App />);
    fireEvent.press((await screen.findAllByText('Members', {}, {timeout: 5000}))[0]);
    expect(await screen.findByText(/No members yet/)).toBeTruthy();
    expect(screen.getByText('All 0')).toBeTruthy();

    await openAddMember();

    // Required fields.
    fireEvent.press(screen.getByText('Save member'));
    expect(await screen.findByText("Enter the member's name.")).toBeTruthy();
    expect(screen.getByText('Enter a mobile number.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Full name'), 'Kiran Solanki');
    fireEvent.changeText(screen.getByLabelText('Mobile number'), '12345');
    fireEvent.press(screen.getByText('Save member'));
    expect(await screen.findByText('Enter a 10-digit Indian mobile number.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Mobile number'), '98250 12345');
    fireEvent.changeText(screen.getByLabelText('Address'), 'Joshipura, Junagadh');

    // Male rates by default; pick 3 months. Paid now follows the fee.
    expect(screen.getByText('Package (male rates)')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('3 months, ₹1,500'));
    const end = formatDisplayDate(membershipEndDate(today(), 3));
    expect(await screen.findByText(end)).toBeTruthy();
    expect(screen.getByText(`Morning of ${end}`)).toBeTruthy();
    expect(screen.getByLabelText('Paid now').props.value).toBe('1500');

    // Female rates switch the cards and the fee.
    fireEvent.press(screen.getByText('Female'));
    expect(await screen.findByText('Package (female rates)')).toBeTruthy();
    expect(screen.getByLabelText('Paid now').props.value).toBe('1800');
    fireEvent.press(screen.getByText('Male'));
    await waitFor(() => expect(screen.getByLabelText('Paid now').props.value).toBe('1500'));

    // Overpaying is rejected; a partial payment is allowed.
    fireEvent.changeText(screen.getByLabelText('Paid now'), '2000');
    fireEvent.press(screen.getByText('Save member'));
    expect(await screen.findByText("Paid amount can't be more than the package fee.")).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Paid now'), '1000');
    fireEvent.press(screen.getByText('UPI'));
    fireEvent.press(screen.getByText('Save member'));

    // Member detail.
    expect(await screen.findByText('Kiran Solanki')).toBeTruthy();
    expect(screen.getByText('Male · +91 98250 12345')).toBeTruthy();
    expect(screen.getByText('Paid ₹1,000 of ₹1,500')).toBeTruthy();
    expect(screen.getAllByText('₹500 due').length).toBeGreaterThan(0);
    expect(screen.getByText(`${formatDisplayDate(today())} · UPI`)).toBeTruthy();

    // Back to the list.
    fireEvent.press(screen.getByLabelText('Back'));
    expect(await screen.findByText('Due ₹500')).toBeTruthy();
    expect(screen.getByText('All 1')).toBeTruthy();
    expect(screen.getByText('Dues 1')).toBeTruthy();
    expect(screen.getByText('Active 1')).toBeTruthy();

    // Search.
    fireEvent.changeText(screen.getByLabelText('Search members'), 'pooja');
    expect(await screen.findByText(/No members match/)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Search members'), '98250');
    expect(await screen.findByText('Kiran Solanki')).toBeTruthy();

    // The same mobile cannot be registered twice.
    await openAddMember();
    fireEvent.changeText(screen.getByLabelText('Full name'), 'Someone Else');
    fireEvent.changeText(screen.getByLabelText('Mobile number'), '+91 9825012345');
    fireEvent.press(screen.getByText('Save member'));
    expect(await screen.findByText('This mobile number already belongs to Kiran Solanki.')).toBeTruthy();

    screen.unmount();
  });
});
