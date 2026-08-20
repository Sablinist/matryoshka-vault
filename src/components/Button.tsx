import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius } from '@/theme';

type Props = ComponentProps<typeof Pressable> & {
  label: string;
  tone?: 'facade' | 'decoy' | 'vault' | 'danger' | 'ghost';
  loading?: boolean;
};

export function Button({ label, tone = 'facade', loading, disabled, style, ...props }: Props) {
  const background =
    tone === 'ghost'
      ? 'transparent'
      : tone === 'danger'
        ? colors.danger
        : colors[tone];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={(state) => [
        styles.button,
        { backgroundColor: background, opacity: state.pressed || disabled ? 0.68 : 1 },
        tone === 'ghost' && styles.ghost,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={tone === 'ghost' ? colors.ink : colors.white} />
      ) : (
        <Text style={[styles.label, tone === 'ghost' && styles.ghostLabel]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: 20,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: {
    borderWidth: 1,
    borderColor: colors.line,
  },
  label: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  ghostLabel: {
    color: colors.ink,
  },
});
