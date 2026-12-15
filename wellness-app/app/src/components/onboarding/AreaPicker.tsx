/**
 * お住まいのエリア（任意）
 *
 * 入口は「23区／関東／それ以外」（AREA_QUICK_PICKS）。
 * 「23区」は区を、「関東」「それ以外」は都県を続けて選ぶ。
 * 東京都23区外（多摩地域・島しょ部）は「関東」側の都県（東京都）として選ぶ。
 * 保存は都道府県コード＋市区町村コード（types/common.ts の Area）。
 */

import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { PREFECTURES, TOKYO_WARDS } from '@/lib/labels';
import { colors, spacing, typography } from '@/theme/tokens';
import { AREA_QUICK_PICKS, KANTO_PREFECTURE_CODES, type Area } from '@/types';

const TOKYO = '13';

type QuickKey = (typeof AREA_QUICK_PICKS)[number]['key'];

function quickKeyOf(area: Area | null): QuickKey | null {
  if (!area) return null;
  if (area.prefecture === TOKYO && area.municipality) return 'tokyo23';
  return (KANTO_PREFECTURE_CODES as readonly string[]).includes(area.prefecture)
    ? 'kanto'
    : 'other';
}

interface Props {
  value: Area | null;
  onChange: (area: Area | null) => void;
}

export function AreaPicker({ value, onChange }: Props) {
  // 「23区」「関東」「それ以外」は続けて選ぶまで値が決まらないので、入口の選択は別に持つ
  const [quick, setQuick] = useState<QuickKey | null>(quickKeyOf(value));
  const quickPicks = AREA_QUICK_PICKS.map((p) => ({ value: p.key, label: p.label }));

  const onQuick = ([key]: QuickKey[]) => {
    setQuick(key ?? null);
    // 区・都道府県を続けて選ぶまでは未入力（null）のままにする
    onChange(null);
  };

  const wardOptions = Object.entries(TOKYO_WARDS).map(([code, name]) => ({
    value: code,
    label: name,
  }));
  const kantoOptions = KANTO_PREFECTURE_CODES.map((code) => ({
    value: code,
    label: code === TOKYO ? '東京都（23区外）' : (PREFECTURES[code] ?? code),
  }));
  const otherOptions = Object.entries(PREFECTURES)
    .filter(([code]) => !(KANTO_PREFECTURE_CODES as readonly string[]).includes(code))
    .map(([code, name]) => ({ value: code, label: name }));

  return (
    <View style={styles.wrap}>
      <ChoiceChips options={quickPicks} selected={quick ? [quick] : []} onChange={onQuick} />

      {quick === 'tokyo23' && (
        <View style={styles.sub}>
          <Text style={styles.subLabel}>区を選んでください</Text>
          <ChoiceChips
            options={wardOptions}
            selected={value?.municipality ? [value.municipality] : []}
            onChange={([code]) =>
              onChange(code ? { prefecture: TOKYO, municipality: code } : null)
            }
          />
        </View>
      )}

      {quick === 'kanto' && (
        <View style={styles.sub}>
          <Text style={styles.subLabel}>都県を選んでください</Text>
          <ChoiceChips
            options={kantoOptions}
            selected={value?.prefecture ? [value.prefecture] : []}
            onChange={([code]) => onChange(code ? { prefecture: code, municipality: null } : null)}
          />
        </View>
      )}

      {quick === 'other' && (
        <View style={styles.sub}>
          <Text style={styles.subLabel}>都道府県を選んでください</Text>
          <ChoiceChips
            options={otherOptions}
            selected={value?.prefecture ? [value.prefecture] : []}
            onChange={([code]) => onChange(code ? { prefecture: code, municipality: null } : null)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  sub: {
    gap: spacing.sm,
    paddingLeft: spacing.md,
    borderLeftColor: colors.line,
    borderLeftWidth: 2,
  },
  subLabel: {
    ...typography.caption,
    color: colors.inkMuted,
  },
});
