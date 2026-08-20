import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoadingScreen } from '@/components/LoadingScreen';
import { AccessProvider, useAccess } from '@/context/AccessContext';
import { DecoyNotesScreen } from '@/screens/DecoyNotesScreen';
import { FacadeScreen } from '@/screens/FacadeScreen';
import { PinScreen } from '@/screens/PinScreen';
import { VaultScreen } from '@/screens/VaultScreen';

function RootScreen() {
  const { level, ready, error } = useAccess();
  if (!ready || error) return <LoadingScreen error={error} />;

  return (
    <>
      <StatusBar style="dark" />
      {level === 'facade' && <FacadeScreen />}
      {level === 'pin' && <PinScreen />}
      {level === 'decoy' && <DecoyNotesScreen />}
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
