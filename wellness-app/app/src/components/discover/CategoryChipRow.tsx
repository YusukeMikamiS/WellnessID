/**
 * カテゴリのチップ（ホーム上部の横スクロール）
 *
 * 種別（商品・店舗・専門家）でグループ分けせず、order 順にフラットに並べる。
 * 種別ごとの一覧は「探す」タブのカテゴリから探すが担う。
 * 読み込み中・エラーのときは何も出さない（ホームの主役ではないため）。
 */

import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';

import { discover } from '@/api';
import { colors, radius, spacing, typography } from '@/theme/tokens';

import { AppIcon } from '../ui/AppIcon';

interface Props {
  /** 外側の ScrollView のスタイル（親の余白を打ち消して画面端まで流すときに使う） */
  style?: StyleProp<ViewStyle>;
  /** チップ列の内側の余白 */
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function CategoryChipRow({ style, contentContainerStyle }: Props) {
  const categories = useQuery(discover.categoriesQuery);
  if (!categories.data || categories.data.size === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.row, contentContainerStyle]}
    >
      {[...categories.data.values()].map((c) => (
        <Link
          key={c.id}
          href={{ pathname: '/discover/category/[id]', params: { id: c.id } }}
          asChild
        >
          <Pressable style={styles.chip}>
            <AppIcon set="category" id={c.id} size={18} />
            <Text style={styles.name} numberOfLines={1}>
              {c.name}
            </Text>
          </Pressable>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  name: {
    ...typography.caption,
    color: colors.ink,
  },
});
