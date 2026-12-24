import { AccessibilityProvider } from '../accessibility/AccessibilityContext';
import { PerformanceBootstrap } from '../performance/PerformanceBootstrap';
import { SecurityBootstrap } from '../security/SecurityBootstrap';
import { AppProviders } from './providers/AppProviders';
import { AuthGate } from './providers/AuthGate';
import { DailySummaryBootstrap } from './providers/DailySummaryBootstrap';
import { LockGate } from './providers/LockGate';
import { RootNavigator } from '../navigation/RootNavigator';

// The factory's ReliabilityBootstrap is left out on purpose: it fetches remote config from an API.
// All gym data is on the Gym server (src/api/gymApi.ts); AuthGate signs the gym owner in first.
export function App() {
  return (
    <SecurityBootstrap>
      <PerformanceBootstrap>
        <AccessibilityProvider>
          <AppProviders>
            <AuthGate>
              <DailySummaryBootstrap />
              <LockGate>
                <RootNavigator />
              </LockGate>
            </AuthGate>
          </AppProviders>
        </AccessibilityProvider>
      </PerformanceBootstrap>
    </SecurityBootstrap>
  );
}
