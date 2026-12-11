/**
 * 悩み別ランキングのカード（ホームの横スクロール用）
 *
 * 1つの悩みの上位数件を RankingRow で並べ、その悩みの全ランキング（discover/concern/[id]）へつなぐ。
 * 【規約】母数 n の表示は RankingRow に任せる（CLAUDE.md §3-7）。
 */

import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { Concern, Item, RankingEntry } from '@/types';

import { AppIcon } from '../ui/AppIcon';

import { RankingRow } from './RankingRow';

interface Props {
  concern: Concern;
  rows: { entry: RankingEntry }[];
  items: Map<string, Item> | undefined;
}

export function ConcernRankingCard({ concern, rows, items }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <AppIcon set="concern" id={concern.id} size={22} />
        <Text style={styles.title} numberOfLines={1}>
          {concern.name}
        </Text>
      </View>
      <View>
        {rows.map(({ entry }, i) => {
          const item = items?.get(entry.itemId);
          if (!item) return null;
          return (
            <RankingRow
              key={entry.itemId}
              rank={i + 1}
              item={item}
              score={entry.score}
              n={entry.n}
              solicitedN={entry.solicitedN}
              last={i === rows.length - 1}
            />
          );
        })}
      </View>
      <Link
        href={{ pathname: '/discover/concern/[id]', params: { id: concern.id } }}
        style={styles.more}
      >
        もっと見る ›
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 300,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.xs,
  },
  title: {
    ...typography.titleMd,
    color: colors.ink,
    flexShrink: 1,
  },
  more: {
    ...typography.caption,
    color: colors.primary,
    textAlign: 'right',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderTopColor: colors.line,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
