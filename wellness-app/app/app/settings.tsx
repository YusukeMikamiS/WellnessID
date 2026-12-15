/**
 * ⑰ 設定
 *
 * プロフィール・ログアウト・退会（AccountSection）、ブロックしたユーザー（BlockedUsersSection）、
 * 利用規約・プライバシーポリシーの本文（LegalTextBox）を縦に並べる。
 */
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountSection } from '@/components/settings/AccountSection';
import { BlockedUsersSection } from '@/components/settings/BlockedUsersSection';
import { LegalTextBox } from '@/components/settings/LegalTextBox';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
    >
      <AccountSection />
      <BlockedUsersSection />
      <View style={styles.legalCard}>
        <Text style={styles.legalTitle}>利用規約・プライバシーポリシー</Text>
        <LegalTextBox maxHeight={260} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  legalCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: spacing.base,
    gap: spacing.sm,
  },
  legalTitle: {
    ...typography.titleMd,
    color: colors.ink,
  },
});
