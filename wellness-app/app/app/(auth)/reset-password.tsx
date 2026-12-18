/**
 * パスワード再設定
 *
 * メールアドレスを入力してもらい、Firebase Auth の再設定メールを送る（login.tsx からの導線）。
 * 登録の有無に関わらず同じ成功メッセージを出す（メールアドレスの存在を外部に漏らさないため）。
 */

import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { auth } from '@/api';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { type ResetPasswordValues, resetPasswordSchema } from '@/lib/validation';
import { colors, fontFamily, semantic, spacing, typography } from '@/theme/tokens';

export default function ResetPasswordScreen() {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    setSubmitError(null);
    try {
      await auth.sendPasswordReset(email);
      setSent(true);
    } catch (error) {
      setSubmitError(auth.authErrorMessage(error));
    }
  });

  if (sent) {
    return (
      <View style={styles.sentRoot}>
        <Text style={styles.sentTitle}>メールを送信しました</Text>
        <Text style={styles.sentBody}>
          入力されたメールアドレス宛に、パスワード再設定用のメールをお送りしました。
          {'\n'}届かない場合は、メールアドレスが未登録の可能性があります。
        </Text>
        <Link href="/login" replace style={styles.link}>
          ログイン画面に戻る
        </Link>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.lead}>
          登録したメールアドレスを入力してください。パスワード再設定用のメールをお送りします。
        </Text>

        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <TextField
              label="メールアドレス"
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              onSubmitEditing={() => void onSubmit()}
              error={errors.email?.message}
            />
          )}
        />

        {submitError && <Text style={styles.submitError}>{submitError}</Text>}
        <Button label="再設定メールを送る" onPress={() => void onSubmit()} loading={isSubmitting} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.base,
  },
  lead: {
    ...typography.bodySm,
    color: colors.inkMuted,
  },
  submitError: {
    ...typography.bodySm,
    color: semantic.danger,
  },
  sentRoot: {
    flex: 1,
    backgroundColor: colors.bg,
    padding: spacing.lg,
    gap: spacing.base,
    justifyContent: 'center',
  },
  sentTitle: {
    ...typography.titleMd,
    fontFamily: fontFamily.bodyBold,
    color: colors.ink,
    textAlign: 'center',
  },
  sentBody: {
    ...typography.bodySm,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  link: {
    ...typography.bodySm,
    color: colors.primary,
    fontFamily: fontFamily.bodyBold,
    textAlign: 'center',
    marginTop: spacing.base,
  },
});
