/**
 * 利用規約・プライバシーポリシー本文のスクロール表示（新規登録・設定画面で共用）
 */
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRIVACY_TEXT, TERMS_TEXT } from '@/lib/legalText';
import { colors, radius, spacing, typography } from '@/theme/tokens';

interface Props {
  maxHeight?: number;
}

export function LegalTextBox({ maxHeight = 220 }: Props) {
  return (
    <ScrollView style={[styles.legalBox, { maxHeight }]} nestedScrollEnabled>
      <Text style={styles.legalText}>{TERMS_TEXT}</Text>
      <View style={styles.legalDivider} />
      <Text style={styles.legalText}>{PRIVACY_TEXT}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  legalBox: {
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
});
