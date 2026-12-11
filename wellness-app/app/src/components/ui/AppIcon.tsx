/**
 * 悩み・目的タグ／カテゴリのアイコン画像
 *
 * 画像は src/assets/icons.ts のルックアップテーブルから引く。
 * 未対応の id（今後増えたタグ・カテゴリなど）や空の id のときは何も描画しない（落ちないようにするため）。
 */

import { Image, type ImageStyle, type StyleProp } from 'react-native';

import { CATEGORY_ICONS, CONCERN_ICONS } from '@/assets/icons';

/** どちらの画像セットから引くか（悩み・目的タグ ／ カテゴリ） */
export type AppIconSet = 'concern' | 'category';

interface Props {
  set: AppIconSet;
  /** 悩み・目的タグの id ／ カテゴリの id */
  id: string | undefined;
  /** 一辺の長さ（正方形） */
  size?: number;
  style?: StyleProp<ImageStyle>;
}

export function AppIcon({ set, id, size = 24, style }: Props) {
  if (!id) return null;
  const source = (set === 'concern' ? CONCERN_ICONS : CATEGORY_ICONS)[id];
  if (!source) return null;
  return (
    <Image
      source={source}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
    />
  );
}
