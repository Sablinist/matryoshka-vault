import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useAccess } from '@/context/AccessContext';
import { colors, radius } from '@/theme';

export function PinScreen() {
  const { cancelPin, submitPin, pinError } = useAccess();
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (pin.length < 4) return;
    setLoading(true);
    const success = await submitPin(pin);
    if (!success) setPin('');
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.lock}>●</View>
        <Text style={styles.title}>Введите PIN</Text>
        <Text style={styles.subtitle}>Раздел защищён локальным кодом</Text>
        <TextInput
          autoFocus
          value={pin}
          onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 8))}
          onSubmitEditing={() => void submit()}
          secureTextEntry
          keyboardType="number-pad"
          placeholder="••••"
          placeholderTextColor={colors.muted}
          style={styles.input}
          textAlign="center"
          maxLength={8}
        />
        {pinError && <Text style={styles.error}>{pinError}</Text>}
        <View style={styles.actions}>
          <Button label="Продолжить" tone="decoy" loading={loading} onPress={() => void submit()} />
          <Button label="Отмена" tone="ghost" onPress={cancelPin} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  root: { flex: 1, justifyContent: 'center', padding: 28, gap: 14 },
  lock: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 24,
    color: colors.decoy,
    backgroundColor: colors.decoySoft,
    lineHeight: 62,
  },
  title: { textAlign: 'center', fontSize: 28, fontWeight: '900', color: colors.ink, marginTop: 10 },
  subtitle: { textAlign: 'center', color: colors.muted, fontSize: 15 },
  input: {
    height: 64,
    marginTop: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    fontSize: 26,
    letterSpacing: 12,
    color: colors.ink,
  },
  error: { color: colors.danger, textAlign: 'center', fontSize: 14 },
  actions: { gap: 10, marginTop: 12 },
});
