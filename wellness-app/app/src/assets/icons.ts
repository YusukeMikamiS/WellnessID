/**
 * 悩み・目的タグとカテゴリのアイコン画像（背景透明の PNG）
 *
 * Metro は require() に静的な文字列リテラルしか受け付けない（変数でパスを組み立てられない）ため、
 * id ごとに1行ずつ require を書いたルックアップテーブルにしている。
 * 画像の実体は app/assets/icons/{concerns,categories}/{id}.png。ファイル名は各 id と一致させる。
 * 表示は src/components/ui/AppIcon.tsx を使う。ここにない id は何も描画しない。
 */

/* eslint-disable @typescript-eslint/no-require-imports -- Metro の画像は require で読み込む */

import type { ImageSourcePropType } from 'react-native';

/** 悩み・目的タグ（INITIAL_CONCERNS の14件） */
export const CONCERN_ICONS: Record<string, ImageSourcePropType> = {
  shoulder: require('../../assets/icons/concerns/shoulder.png'),
  posture: require('../../assets/icons/concerns/posture.png'),
  move: require('../../assets/icons/concerns/move.png'),
  tone: require('../../assets/icons/concerns/tone.png'),
  fatigue: require('../../assets/icons/concerns/fatigue.png'),
  sleep: require('../../assets/icons/concerns/sleep.png'),
  refresh: require('../../assets/icons/concerns/refresh.png'),
  hair: require('../../assets/icons/concerns/hair.png'),
  skin: require('../../assets/icons/concerns/skin.png'),
  golf: require('../../assets/icons/concerns/golf.png'),
  run: require('../../assets/icons/concerns/run.png'),
  focus: require('../../assets/icons/concerns/focus.png'),
  stamina: require('../../assets/icons/concerns/stamina.png'),
  health: require('../../assets/icons/concerns/health.png'),
};

/** カテゴリ（初版15件） */
export const CATEGORY_ICONS: Record<string, ImageSourcePropType> = {
  protein: require('../../assets/icons/categories/protein.png'),
  supp: require('../../assets/icons/categories/supp.png'),
  wearable: require('../../assets/icons/categories/wearable.png'),
  recovery: require('../../assets/icons/categories/recovery.png'),
  sleep: require('../../assets/icons/categories/sleep.png'),
  gear: require('../../assets/icons/categories/gear.png'),
  beauty: require('../../assets/icons/categories/beauty.png'),
  personal: require('../../assets/icons/categories/personal.png'),
  pilates: require('../../assets/icons/categories/pilates.png'),
  seitai: require('../../assets/icons/categories/seitai.png'),
  headspa: require('../../assets/icons/categories/headspa.png'),
  sauna: require('../../assets/icons/categories/sauna.png'),
  recstudio: require('../../assets/icons/categories/recstudio.png'),
  esthetic: require('../../assets/icons/categories/esthetic.png'),
  pro: require('../../assets/icons/categories/pro.png'),
};
