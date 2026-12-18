/**
 * ② オンボーディング（3ステップ）
 *
 * 1. 最近どうですか？ … 悩み・目的を選ぶ（複数可）
 * 2. あなたのこと     … 年代・性別・運動の頻度（必須）、エリア（任意）
 * 3. 準備できました   … あなたと近い人の口コミ件数と、近い人が選んだもの
 *
 * 入力はプロフィールの下書き（stores/profile.ts）として端末に保存し、会員登録で引き継ぐ。
 * 1では右上に「skip」を出し、悩み・目的を選ばずに2へ進める（ホームへは戻らない）。
 * 設定画面から開いたときは、入力済みの内容から始まる。
 */

import { useQuery } from '@tanstack/react-query';
import { Link, Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { discover, onboard, ranking } from '@/api';
import { RankingRow } from '@/components/item/RankingRow';
import { ProfileBasicsFields } from '@/components/onboarding/ProfileBasicsFields';
import { Button } from '@/components/ui/Button';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { QueryState } from '@/components/ui/QueryState';
import { AGE_BAND_LABELS, areaLabel, EXERCISE_FREQ_LABELS, GENDER_LABELS } from '@/lib/labels';
import { mergeCohortRanking } from '@/lib/ranking';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, fontFamily, radius, spacing, typography } from '@/theme/tokens';
import {
  type AgeBand,
  COHORT_MIN_N,
  type Area,
  cohortKey,
  type ExerciseFreq,
  type Gender,
  type ItemKind,
  rankingPaths,
  scopeKeys,
} from '@/types';

type Step = 1 | 2 | 3;
const TITLES: Record<Step, string> = {
  1: '最近どうですか？',
  2: 'あなたのこと',
  3: '準備できました',
};
const PICKS_PER_KIND = 3;

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const saved = useProfileStore((s) => s.profile);
  const setProfile = useProfileStore((s) => s.setProfile);
  const signedIn = useSession((s) => s.status === 'signedIn');

  const [step, setStep] = useState<Step>(1);
  const [goals, setGoals] = useState<string[]>(saved?.goals ?? []);
  const [ageBand, setAgeBand] = useState<AgeBand | undefined>(saved?.ageBand ?? undefined);
  const [gender, setGender] = useState<Gender | undefined>(saved?.gender ?? undefined);
  const [exerciseFreq, setExerciseFreq] = useState<ExerciseFreq | undefined>(
    saved?.exerciseFreq ?? undefined,
  );
  const [area, setArea] = useState<Area | null>(saved?.area ?? null);

  const concerns = useQuery(onboard.concernsQuery);
  const canFinish = ageBand != null && gender != null && exerciseFreq != null;

  const finish = () => {
    if (!canFinish) return;
    setProfile({ goals, ageBand, gender, exerciseFreq, area });
    setStep(3);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: TITLES[step],
          // headerRight / headerLeft は Stack.Screen の options 更新がマージされるため、
          // 対象外のステップでは明示的に undefined を渡して前のステップのボタンを消す
          // （条件付きスプレッドでキーごと省略すると、古いボタンが残ってしまう）
          headerRight:
            step === 1
              ? () => (
                  <Pressable
                    onPress={() => setStep(2)}
                    hitSlop={12}
                    accessibilityLabel={
                      goals.length === 0 ? '悩み・目的の選択をスキップして次へ' : '次へ進む'
                    }
                  >
                    <Text style={styles.skip}>{goals.length === 0 ? 'skip' : '次へ'}</Text>
                  </Pressable>
                )
              : undefined,
          headerLeft:
            step > 1
              ? () => (
                  <Pressable onPress={() => setStep((s) => (s - 1) as Step)} hitSlop={12}>
                    <Text style={styles.back}>‹ 戻る</Text>
                  </Pressable>
                )
              : undefined,
        }}
      />
      <View style={styles.progress}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={[styles.bar, i <= step && styles.barOn]} />
        ))}
      </View>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
      >
        {step === 1 && (
          <>
            <Text style={styles.lead}>
              気になっていることを1つ以上選んでください（複数選択可）。{'\n'}
              選んだ内容から、カテゴリを横断して探せるようになります。
            </Text>
            <QueryState
              subject="悩み・目的"
              isPending={concerns.isPending}
              error={concerns.error}
              onRetry={() => void concerns.refetch()}
            />
            {concerns.data && (
              <ChoiceChips
                grid
                multiple
                options={concerns.data.map((c) => ({
                  value: c.id,
                  label: c.name,
                  icon: { set: 'concern' as const, id: c.id },
                }))}
                selected={goals}
                onChange={setGoals}
              />
            )}
            <Button
              label={`次へ（${goals.length}件選択中）`}
              onPress={() => setStep(2)}
              disabled={goals.length === 0}
            />
            {goals.length === 0 && <Text style={styles.note}>1つ以上選ぶと次に進めます</Text>}
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.lead}>
              同じような年代・生活の人が何を選んでいるかを出すために使います。
              <Text style={styles.bold}>年代・性別・運動の頻度</Text>
              の3つは入力をお願いします（エリアは任意です）。
            </Text>
            <ProfileBasicsFields
              ageBand={ageBand}
              gender={gender}
              exerciseFreq={exerciseFreq}
              area={area}
              onChangeAgeBand={setAgeBand}
              onChangeGender={setGender}
              onChangeExerciseFreq={setExerciseFreq}
              onChangeArea={setArea}
            />
            <Button label="これで探してみる" onPress={finish} disabled={!canFinish} />
            {!canFinish && (
              <Text style={styles.note}>年代・性別・運動の頻度をすべて選ぶと次に進めます</Text>
            )}
            <Text style={styles.note}>
              入力内容は、あなたと近い人の評価を出すために使います。口コミを投稿すると、
              年代・性別・エリア・運動の頻度が口コミと一緒に表示されます。
            </Text>
          </>
        )}

        {step === 3 && ageBand && gender && exerciseFreq && (
          <Result
            ageBand={ageBand}
            gender={gender}
            exerciseFreq={exerciseFreq}
            area={area}
            goalNames={goals
              .map((g) => concerns.data?.find((c) => c.id === g)?.name)
              .filter((n): n is string => n != null)}
            // オンボーディングはどこから開かれても「ホームに行く」が目的なので、
            // スタック状態で分岐させず常に置き換える（canDismiss/dismiss系は使わない）
            onStart={() => router.replace('/')}
            showSignup={!signedIn}
          />
        )}
      </ScrollView>
    </>
  );
}

interface ResultProps {
  ageBand: AgeBand;
  gender: Gender;
  exerciseFreq: ExerciseFreq;
  area: Area | null;
  goalNames: string[];
  onStart: () => void;
  showSignup: boolean;
}

/** 3. 準備できました：近い人の口コミ件数と、近い人が選んだ商品・店舗 */
function Result({
  ageBand,
  gender,
  exerciseFreq,
  area,
  goalNames,
  onStart,
  showSignup,
}: ResultProps) {
  const myCohort = cohortKey(ageBand, gender);
  const overall = useQuery(ranking.rankingQuery(rankingPaths.overall()));
  const cohort = useQuery(ranking.rankingQuery(rankingPaths.cohort(myCohort, scopeKeys.overall())));
  const estimate = useQuery(onboard.cohortEstimateQuery(ageBand, gender));

  const rows = useMemo(
    () => mergeCohortRanking(overall.data?.entries ?? [], cohort.data?.entries ?? []),
    [overall.data, cohort.data],
  );
  const items = useQuery(discover.itemsByIdsQuery(rows.map((r) => r.entry.itemId)));
  const pick = (kinds: ItemKind[]) =>
    rows
      .filter((r) => {
        const kind = items.data?.get(r.entry.itemId)?.kind;
        return kind != null && kinds.includes(kind) && r.entry.n >= COHORT_MIN_N;
      })
      .slice(0, PICKS_PER_KIND);

  const summary = [
    `${AGE_BAND_LABELS[ageBand]}・${GENDER_LABELS[gender]}`,
    areaLabel(area),
    `運動 ${EXERCISE_FREQ_LABELS[exerciseFreq]}`,
  ].filter(Boolean);

  const section = (title: string, kinds: ItemKind[]) => {
    const list = pick(kinds);
    if (list.length === 0) return null;
    return (
      <View style={styles.pickSection}>
        <Text style={styles.pickTitle}>{title}</Text>
        {list.map((row, i) => {
          const item = items.data?.get(row.entry.itemId);
          if (!item) return null;
          return (
            <RankingRow
              key={item.id}
              rank={i + 1}
              item={item}
              score={row.entry.score}
              n={row.entry.n}
              solicitedN={row.entry.solicitedN}
              near={row.near}
              last={i === list.length - 1}
            />
          );
        })}
      </View>
    );
  };

  return (
    <>
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>あなたと近い人は</Text>
        <Text style={styles.heroNumber}>
          {estimate.data?.n ?? 0}
          <Text style={styles.heroUnit}>人</Text>
        </Text>
        <Text style={styles.heroSummary}>
          {summary.join(' ／ ')}
          {goalNames.length > 0 && `\n目的：${goalNames.slice(0, 3).join(' / ')}`}
        </Text>
      </View>
      <QueryState
        subject="ランキング"
        isPending={overall.isPending || cohort.isPending || estimate.isPending}
        error={overall.error ?? cohort.error ?? estimate.error}
      />
      {section('近い人が選んだ PRODUCTS', ['product'])}
      {section('近い人が選んだ SERVICES', ['service', 'pro'])}
      <Text style={styles.note}>
        近い人の口コミが{COHORT_MIN_N}件未満のものは、総合評価で表示しています。
      </Text>
      <Button label="はじめる" onPress={onStart} />
      {showSignup && (
        <Link href="/signup" asChild>
          <Pressable style={styles.ghostLink}>
            <Text style={styles.ghostLinkText}>無料登録して記録を残す</Text>
          </Pressable>
        </Link>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.base,
    gap: spacing.lg,
  },
  skip: {
    marginHorizontal: spacing.base,
    fontFamily: fontFamily.bodyBold,
    fontSize: 13,
    color: colors.primary,
  },
  back: {
    ...typography.bodySm,
    color: colors.primary,
    marginHorizontal: spacing.sm,
  },
  progress: {
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.base,
    backgroundColor: colors.bg,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.tint,
  },
  barOn: {
    backgroundColor: colors.primary,
  },
  lead: {
    ...typography.bodySm,
    color: colors.inkMuted,
  },
  bold: {
    fontFamily: fontFamily.bodyBold,
    color: colors.ink,
  },
  note: {
    ...typography.caption,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  hero: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  heroLabel: {
    ...typography.bodySm,
    color: colors.inkMuted,
  },
  heroNumber: {
    ...typography.displayLg,
    fontSize: 44,
    lineHeight: 52,
    color: colors.primary,
  },
  heroUnit: {
    ...typography.titleMd,
    color: colors.primary,
  },
  heroSummary: {
    ...typography.caption,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  pickSection: {
    gap: spacing.sm,
  },
  pickTitle: {
    ...typography.titleMd,
    color: colors.ink,
  },
  ghostLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  ghostLinkText: {
    ...typography.titleMd,
    color: colors.primary,
  },
});
