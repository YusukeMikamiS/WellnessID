/**
 * ボタン（primary：主操作／ghost：副操作／danger：退会など取り消せない操作）
 *
 * 【注意】Pressable の style に関数（({ pressed }) => [...]）を渡すと、
 * NativeWind（jsxImportSource: 'nativewind'）配下の実機ビルドでスタイル自体が
 * 当たらなくなる現象を確認したため、pressed state は useState で持ち、
 * style には常に配列（非関数）を渡す。
 */

import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, semantic, spacing, typography } from '@/theme/tokens';

interface Props {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
}

export function Button({ label, onPress, variant = 'primary', disabled, loading }: Props) {
  const inactive = disabled || loading;
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[
        styles.base,
        styles[variant],
        inactive && styles.inactive,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'ghost' ? colors.primary : colors.surface} />
      ) : (
        <Text
          style={[
            styles.label,
            variant === 'ghost' ? styles.ghostLabel : styles.primaryLabel,
            inactive && styles.inactiveLabel,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    alignSelf: 'stretch',
    borderRadius: radius.lg,
    paddingVertical: spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  primary: {
    backgroundColor: colors.primary,
  },
  danger: {
    backgroundColor: semantic.danger,
  },
  ghost: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
  },
  inactive: {
    backgroundColor: colors.tint,
    borderColor: colors.tint,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    ...typography.titleMd,
  },
  primaryLabel: {
    color: colors.surface,
  },
  ghostLabel: {
    color: colors.primary,
  },
  inactiveLabel: {
    color: colors.inkMuted,
  },
});
