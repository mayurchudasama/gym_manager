import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import {Alert, type AlertButton} from 'react-native';

import {App} from '../../app/App';
import {addDaysISO, formatDisplayDate, today} from '@gym/domain/dates';
import '../../localization/i18n';
import '../../../test/signedIn';

jest.setTimeout(30000);

describe('Packages flow', () => {
  it('changes a fee, then adds, edits and deletes a package', async () => {
    render(<App />);
    fireEvent.press(await screen.findByText('Packages', {}, {timeout: 5000}));
    expect(await screen.findByText('₹600')).toBeTruthy();
    expect(screen.getByText('₹5,600')).toBeTruthy();

    // Fee change: empty amount is rejected, a valid one is shown as upcoming and listed in history.
    const tomorrow = formatDisplayDate(addDaysISO(today(), 1));
    fireEvent.press(screen.getByLabelText(/^1 month, Male, ₹600/));
    expect(await screen.findByText('Edit fee · Male, 1 month')).toBeTruthy();
    fireEvent.press(screen.getByText('Save new fee'));
    expect(await screen.findByText('Enter the new fee.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('New fee (₹)'), '650');
    fireEvent.changeText(screen.getByLabelText('Reason (optional)'), 'New equipment');
    fireEvent.press(screen.getByText('Save new fee'));
    expect(await screen.findByText(`₹650 from ${tomorrow}`)).toBeTruthy();
    expect(screen.getByText('₹600')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Save new fee')).toBeNull());

    // Add: everything required is checked first.
    fireEvent.press(screen.getByLabelText('Add package'));
    fireEvent.press(await screen.findByText('Save package'));
    expect(await screen.findByText('Enter the number of months.')).toBeTruthy();
    expect(screen.getAllByText('Enter the new fee.')).toHaveLength(2);
    fireEvent.changeText(screen.getByLabelText('Length in months'), '3');
    fireEvent.changeText(screen.getByLabelText('Male fee (₹)'), '2100');
    fireEvent.changeText(screen.getByLabelText('Female fee (₹)'), '2400');
    fireEvent.press(screen.getByText('Save package'));
    expect(await screen.findByText('A package with this name and length already exists.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Name (optional)'), 'Cardio');
    fireEvent.press(screen.getByText('Save package'));
    expect(await screen.findByText('Cardio (3 months)')).toBeTruthy();
    expect(screen.getByText('₹2,100')).toBeTruthy();

    // Edit.
    fireEvent.press(screen.getByLabelText('Edit package Cardio (3 months)'));
    fireEvent.changeText(await screen.findByLabelText('Length in months'), '40');
    fireEvent.press(screen.getByText('Save package'));
    expect(await screen.findByText('Enter whole months from 1 to 36.')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Length in months'), '2');
    fireEvent.press(screen.getByText('Save package'));
    expect(await screen.findByText('Cardio (2 months)')).toBeTruthy();

    // The new package is offered to a new member.
    fireEvent.press(screen.getByText('Members'));
    fireEvent.press(await screen.findByLabelText('Add member'));
    fireEvent.press(await screen.findByLabelText('Cardio (2 months), ₹2,100'));
    await waitFor(() => expect(screen.getByDisplayValue('2100')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Back'));

    // Delete asks first.
    fireEvent.press(await screen.findByText('Packages'));
    fireEvent.press(await screen.findByLabelText('Edit package Cardio (2 months)'));
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    fireEvent.press(await screen.findByText('Delete package'));
    expect(alert.mock.calls[0][0]).toBe('Delete Cardio (2 months)?');
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    await act(async () => buttons[1].onPress?.());
    await waitFor(() => expect(screen.queryByText('Cardio (2 months)')).toBeNull());

    fireEvent.press(screen.getByText('Fee change history'));
    expect(await screen.findByText(`Effective ${tomorrow}`)).toBeTruthy();
    expect(screen.getByText('Changed by owner · Reason: New equipment')).toBeTruthy();
  });
});
