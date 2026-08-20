import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoadingScreen } from '@/components/LoadingScreen';
import { AccessProvider, useAccess } from '@/context/AccessContext';
import { DecoyNotesScreen } from '@/screens/DecoyNotesScreen';
import { FacadeScreen } from '@/screens/FacadeScreen';
import { PinScreen } from '@/screens/PinScreen';
import { SecuritySetupScreen } from '@/screens/SecuritySetupScreen';
import { VaultPasswordScreen } from '@/screens/VaultPasswordScreen';
import { VaultScreen } from '@/screens/VaultScreen';

function RootScreen() {
  const { level, ready, error } = useAccess();
  if (!ready || error) return <LoadingScreen error={error} />;

  return (
    <>
      <StatusBar style="dark" />
      {level === 'setup' && <SecuritySetupScreen />}
      {level === 'facade' && <FacadeScreen />}
      {level === 'pin' && <PinScreen />}
      {level === 'decoy' && <DecoyNotesScreen />}
      {level === 'vault-password' && <VaultPasswordScreen />}
      {level === 'vault' && <VaultScreen />}
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AccessProvider>
        <RootScreen />
      </AccessProvider>
    </SafeAreaProvider>
  );
}
