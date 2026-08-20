import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

export function LoadingScreen({ error }: { error?: string | null }) {
  return (
    <View style={styles.root}>
      {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={colors.facade} size="large" />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center', padding: 32 },
  error: { color: colors.danger, textAlign: 'center', fontSize: 16 },
});
