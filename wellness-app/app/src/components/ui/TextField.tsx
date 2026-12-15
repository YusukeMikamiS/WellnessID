/**
 * ラベル付きの入力欄。error があれば入力欄の下に出す
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { colors, radius, semantic, spacing, typography } from '@/theme/tokens';

interface Props extends TextInputProps {
  label: string;
  error?: string | undefined;
}

export const TextField = forwardRef<TextInput, Props>(function TextField(
  { label, error, style, ...inputProps },
  ref,
) {
  const [revealed, setRevealed] = useState<boolean>(false);
  const isPassword = inputProps.secureTextEntry === true;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          ref={ref}
          placeholderTextColor={colors.inkMuted}
          style={[
            styles.input,
            isPassword && styles.inputWithToggle,
            error != null && styles.inputError,
            style,
          ]}
          {...inputProps}
          secureTextEntry={isPassword && !revealed}
        />
        {isPassword && (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            hitSlop={12}
            style={styles.toggle}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'パスワードを非表示' : 'パスワードを表示'}
          >
            <Ionicons
              name={revealed ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.inkMuted}
            />
          </Pressable>
        )}
      </View>
      {error != null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  label: {
    ...typography.bodySm,
    color: colors.inkMuted,
  },
  inputWrap: {
    position: 'relative',
  },
  input: {
    ...typography.body,
    color: colors.ink,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  inputWithToggle: {
    paddingRight: spacing.xl + spacing.sm,
  },
  inputError: {
    borderColor: semantic.danger,
  },
  toggle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: spacing.md,
    justifyContent: 'center',
  },
  error: {
    ...typography.caption,
    color: semantic.danger,
  },
});
