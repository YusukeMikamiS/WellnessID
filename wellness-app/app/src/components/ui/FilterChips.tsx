/**
 * 横スクロールの絞り込みチップ（1つだけ選べる）
 * 例：「すべて（11）／PRODUCT（5）／SERVICE（5）」「すべて／あなたと近い人／1年以上継続」
 */

import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme/tokens';

import { AppIcon, type AppIconSet } from './AppIcon';

interface Props<T extends string> {
  /** icon：ラベルの左に出すアイコン（ランキングの悩み別チップなど） */
  options: readonly { value: T; label: string; icon?: { set: AppIconSet; id: string } }[];
  value: T;
  onChange: (value: T) => void;
}

export function FilterChips<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroller}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.chip, selected && styles.selected]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            {option.icon != null && (
              <AppIcon set={option.icon.set} id={option.icon.id} size={18} />
            )}
            <Text style={[styles.label, selected && styles.selectedLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // 画面の左右の余白を越えてスクロールさせる
  scroller: {
    marginHorizontal: -spacing.base,
    flexGrow: 0,
  },
  row: {
    paddingHorizontal: spacing.base,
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
    paddingHorizontal: spacing.base,
  },
  selected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  label: {
    ...typography.bodySm,
    color: colors.ink,
  },
  selectedLabel: {
    color: colors.surface,
  },
});
