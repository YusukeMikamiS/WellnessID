/**
 * ④ 新規登録
 *
 * ニックネーム・メールアドレス・パスワードと、オンボーディングで入力したプロフィールで登録する。
 * プロフィール（年代・性別・運動の頻度）は未入力でも登録できる。未入力の人には、
 * 初めて口コミを投稿するときに入力してもらう（discover/item/[id]/post.tsx）。
 *
 * 【規約】利用規約・プライバシーポリシーへの同意を得てから登録する（App Store / Google Play 審査要件）。
 * 退会後も口コミが匿名で残ること（TODO-A）も、同意チェックボックスの文言で明示する。
 * 本文は src/lib/legalText.ts（M2 の法務確認前のドラフト）。
 * 本文を書く際は、Amazon・楽天のアフィリエイト開示文言も含めること（ExternalLinks.tsx参照）。
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { auth } from '@/api';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { AGE_BAND_LABELS, areaLabel, EXERCISE_FREQ_LABELS, GENDER_LABELS } from '@/lib/labels';
import { PRIVACY_TEXT, TERMS_TEXT } from '@/lib/legalText';
import { PASSWORD_MIN_LENGTH, type SignUpValues, signUpSchema } from '@/lib/validation';
import { useProfileStore } from '@/stores/profile';
import { colors, fontFamily, radius, semantic, spacing, typography } from '@/theme/tokens';
import type { UserProfile } from '@/types';

export default function SignupScreen() {
  const router = useRouter();
  const draft = useProfileStore((s) => s.profile);
  // 未入力の項目は null／空配列のまま登録し、初めての口コミ投稿の前に入力してもらう
  const profile: UserProfile = {
    ageBand: draft?.ageBand ?? null,
    gender: draft?.gender ?? null,
    exerciseFreq: draft?.exerciseFreq ?? null,
    area: draft?.area ?? null,
    goals: draft?.goals ?? [],
  };
  const { ageBand, gender, exerciseFreq } = profile;
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState<boolean>(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { nickname: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await auth.signUp({ ...values, profile });
      if (router.canDismiss()) router.dismissAll();
      else router.replace('/');
    } catch (error) {
      setSubmitError(auth.authErrorMessage(error));
    }
  });

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.lead}>
          無料登録で、口コミの投稿・参考になった・MY WELLNESS の記録が使えるようになります。
        </Text>

        <Controller
          control={control}
          name="nickname"
          render={({ field }) => (
            <TextField
              label="ニックネーム（口コミに表示されます）"
              placeholder="例：kenta_f"
              autoCapitalize="none"
              testID="signup-nickname"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.nickname?.message}
            />
          )}
        />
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
              testID="signup-email"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.email?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <TextField
              label="パスワード"
              placeholder={`${PASSWORD_MIN_LENGTH}文字以上`}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              testID="signup-password"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.password?.message}
            />
          )}
        />

        <View style={styles.profileCard}>
          <Text style={styles.profileTitle}>オンボーディングで入力済みの情報</Text>
          {ageBand && gender && exerciseFreq ? (
            <>
              <Text style={styles.profileText}>
                {[
                  `${AGE_BAND_LABELS[ageBand]}・${GENDER_LABELS[gender]}`,
                  areaLabel(profile.area),
                  `運動 ${EXERCISE_FREQ_LABELS[exerciseFreq]}`,
                ]
                  .filter(Boolean)
                  .join(' ／ ')}
              </Text>
              <Link href="/onboarding" style={styles.link}>
                変更する ›
              </Link>
            </>
          ) : (
            <>
              <Text style={styles.profileText}>
                まだ入力されていません。口コミを投稿するときに入力をお願いします。
              </Text>
              <Link href="/onboarding" style={styles.link}>
                入力する ›
              </Link>
            </>
          )}
        </View>

        <Text style={styles.profileTitle}>利用規約・プライバシーポリシー</Text>
        <ScrollView style={styles.legalBox} nestedScrollEnabled>
          <Text style={styles.legalText}>{TERMS_TEXT}</Text>
          <View style={styles.legalDivider} />
          <Text style={styles.legalText}>{PRIVACY_TEXT}</Text>
        </ScrollView>

        <Pressable
          style={styles.agree}
          onPress={() => setAgreed((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          testID="signup-agree"
        >
          <Ionicons
            name={agreed ? 'checkbox' : 'square-outline'}
            size={22}
            color={agreed ? colors.primary : colors.inkMuted}
          />
          <Text style={styles.agreeLabel}>
            利用規約・プライバシーポリシーに同意する（退会後も、投稿した口コミは「退会したユーザー」として匿名で残ります）
          </Text>
        </Pressable>

        {submitError && <Text style={styles.submitError}>{submitError}</Text>}
        <Button
          label="同意して登録する"
          onPress={() => void onSubmit()}
          loading={isSubmitting}
          disabled={!agreed}
        />

        <Text style={styles.footer}>
          登録済みの方は{' '}
          <Link href="/login" replace style={styles.link}>
            ログイン
          </Link>
        </Text>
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
  profileCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  profileTitle: {
    ...typography.bodySm,
    fontFamily: fontFamily.bodyBold,
    color: colors.ink,
  },
  profileText: {
    ...typography.bodySm,
    color: colors.inkMuted,
  },
  link: {
    ...typography.bodySm,
    color: colors.primary,
    fontFamily: fontFamily.bodyBold,
  },
  submitError: {
    ...typography.bodySm,
    color: semantic.danger,
  },
  legalBox: {
    maxHeight: 220,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  legalText: {
    ...typography.caption,
    color: colors.inkMuted,
  },
  legalDivider: {
    borderTopColor: colors.line,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginVertical: spacing.sm,
  },
  agree: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  agreeLabel: {
    ...typography.bodySm,
    color: colors.ink,
    flex: 1,
  },
  footer: {
    ...typography.bodySm,
    color: colors.inkMuted,
    textAlign: 'center',
  },
});
