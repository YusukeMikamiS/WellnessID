/**
 * プロフィールの基本項目（年代・性別・運動の頻度・エリア）の入力欄
 *
 * オンボーディングのステップ2と、口コミ投稿前のプロフィール入力で同じUIを使う。
 * 見出し・リード文は呼び出し側に任せ、ここでは4つの入力欄だけを返す。
 */

import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AreaPicker } from '@/components/onboarding/AreaPicker';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { AGE_BAND_LABELS, EXERCISE_FREQ_LABELS, GENDER_LABELS } from '@/lib/labels';
import { colors, spacing, typography } from '@/theme/tokens';
import {
  AGE_BANDS,
  type AgeBand,
  type Area,
  EXERCISE_FREQS,
  type ExerciseFreq,
  type Gender,
  GENDERS,
} from '@/types';

interface ProfileBasicsFieldsProps {
  ageBand: AgeBand | undefined;
  gender: Gender | undefined;
  exerciseFreq: ExerciseFreq | undefined;
  area: Area | null;
  onChangeAgeBand: (v: AgeBand | undefined) => void;
  onChangeGender: (v: Gender | undefined) => void;
  onChangeExerciseFreq: (v: ExerciseFreq | undefined) => void;
  onChangeArea: (v: Area | null) => void;
}

export function ProfileBasicsFields({
  ageBand,
  gender,
  exerciseFreq,
  area,
  onChangeAgeBand,
  onChangeGender,
  onChangeExerciseFreq,
  onChangeArea,
}: ProfileBasicsFieldsProps) {
  return (
    <>
      <Field label="年代">
        <ChoiceChips
          options={AGE_BANDS.map((v) => ({ value: v, label: AGE_BAND_LABELS[v] }))}
          selected={ageBand ? [ageBand] : []}
          onChange={([v]) => onChangeAgeBand(v)}
        />
      </Field>
      <Field label="性別">
        <ChoiceChips
          options={GENDERS.map((v) => ({ value: v, label: GENDER_LABELS[v] }))}
          selected={gender ? [gender] : []}
          onChange={([v]) => onChangeGender(v)}
        />
      </Field>
      <Field label="運動の頻度">
        <ChoiceChips
          options={EXERCISE_FREQS.map((v) => ({ value: v, label: EXERCISE_FREQ_LABELS[v] }))}
          selected={exerciseFreq ? [exerciseFreq] : []}
          onChange={([v]) => onChangeExerciseFreq(v)}
        />
      </Field>
      <Field label="お住まいのエリア（任意）">
        <AreaPicker value={area} onChange={onChangeArea} />
      </Field>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  fieldLabel: {
    ...typography.titleMd,
    fontSize: 14,
    color: colors.ink,
  },
});
