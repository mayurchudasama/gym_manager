import {render, screen} from '@testing-library/react-native';

import App from '../App';
import '../test/signedIn';

test('opens the database and shows the tab bar when signed in', async () => {
  render(<App />);
  expect(await screen.findByText('Packages', {}, {timeout: 5000})).toBeTruthy();
  expect(screen.getAllByText('Home').length).toBeGreaterThan(0);
  screen.unmount();
});
