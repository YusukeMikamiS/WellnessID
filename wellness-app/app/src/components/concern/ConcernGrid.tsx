/**
 * 悩み・目的の1行の横スクロール（ホームの「最近どうですか？」）
 * 横一列に並べ、画面に収まらないぶんは横スクロールで見せる。並び順は渡された配列の順のまま。
 * セルはカテゴリのチップと同じピル型。タップで ⑦ 悩み別ランキングへ。
 */

import { Link } from 'expo-router';
import {
  Pressable,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';

import { colors, radius, spacing, typography } from '@/theme/tokens';
import type { Concern } from '@/types';

import { AppIcon } from '../ui/AppIcon';

interface Props {
  concerns: readonly Concern[];
  /** 外側の ScrollView のスタイル（親の余白を打ち消して画面端まで流すときに使う） */
  style?: StyleProp<ViewStyle>;
  /** セル列の内側の余白 */
  contentContainerStyle?: StyleProp<ViewStyle>;
}

export function ConcernGrid({ concerns, style, contentContainerStyle }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.row, contentContainerStyle]}
    >
      {concerns.map((concern) => (
        <Link
          key={concern.id}
          href={{ pathname: '/discover/concern/[id]', params: { id: concern.id } }}
          asChild
        >
          <Pressable style={styles.cell} testID={`concern-${concern.id}`}>
            <AppIcon set="concern" id={concern.id} size={22} />
            <Text style={styles.name} numberOfLines={1}>
              {concern.name}
            </Text>
          </Pressable>
        </Link>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    // 横一列に並べるだけ。セル同士の間隔は詰め気味にする
    flexDirection: 'row',
    gap: spacing.xs,
    // セルの高さを揃えて引き伸ばさない（中身に応じた高さのまま縦中央に置く）
    alignItems: 'center',
  },
  cell: {
    // 悩み名を1行に収めるため、幅は固定せず中身（文字数）に応じて決める（カテゴリのチップと同じ）
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    // ピル型は両端が半円になるので、アイコン・文字が曲線にかからないよう左右を広めに取る
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
  name: {
    ...typography.titleMd,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
});
