/**
 * ⑤ ホーム
 *
 * 上から順に：検索バー → カテゴリのチップ → 無料登録の案内 → 悩みから探す入口
 * → あなたと近い人が選んだもの → 悩み別ランキング → 総合ランキング → ウェルネスコラム → 新着の口コミ
 * （モックアップ Phase 1 rev.3 をもとに、検索・カテゴリ導線と悩み別ランキングを追加）
 *
 * 【表示ルール】
 * - 検索バーは見た目だけで、タップで「探す」タブへ移る（検索の実装は search.tsx の1か所に保つ）
 * - 「最近どうですか？」の見出しは初回と90日ごとだけ。それ以外は「悩み・目的から探す」
 * - 悩み別ランキングは、口コミの多い（totalN の大きい）悩みから選ぶ。totalN はサーバーの集計値を並べ替えに使うだけ
 * - 「近い人」は n ≥ COHORT_MIN_N のものだけ近い人の評価で出す。足りない分は総合評価で補い、その旨を明示する
 * - ランキングには母数 n と、依頼・関係者の投稿の内訳を必ず出す（RankingRow）
 * - 総合ランキングのプレビューは暫定で n ≥ COHORT_MIN_N に絞っている。rankScore の重み付けが
 *   決まるまで、口コミ1〜2件で平均5.0のアイテムが上位に並ぶのを避けるため（企画書⑪で要確定）
 */

import Ionicons from '@expo/vector-icons/Ionicons';
import { type UseQueryResult, useQueries, useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { column, discover, onboard, ranking, review } from '@/api';
import { ColumnCard } from '@/components/column/ColumnCard';
import { ConcernGrid } from '@/components/concern/ConcernGrid';
import { CategoryChipRow } from '@/components/discover/CategoryChipRow';
import { ConcernRankingCard } from '@/components/item/ConcernRankingCard';
import { RankingRow } from '@/components/item/RankingRow';
import { ReviewCard } from '@/components/review/ReviewCard';
import { QueryState } from '@/components/ui/QueryState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { AGE_BAND_LABELS, GENDER_LABELS } from '@/lib/labels';
import { profileCohort, shouldShowConcernGreeting, useProfileStore } from '@/stores/profile';
import { useSession, withoutBlocked } from '@/stores/session';
import { colors, elevation, radius, spacing, typography } from '@/theme/tokens';
import {
  COHORT_MIN_N,
  cohortKey,
  type RankingDoc,
  type RankingEntry,
  rankingPaths,
  scopeKeys,
} from '@/types';

const NEAR_COUNT = 3;
const CONCERN_RANKING_COUNT = 3;
const CONCERN_RANKING_ITEM_COUNT = 3;
const OVERALL_COUNT = 4;
const LATEST_REVIEW_COUNT = 3;
/**
 * 現状固定の14件のタグのうち、趣味・スポーツ系とみなす2件。
 * ほかは健康・美容の悩みなので、選んでいなければ悩み・目的の並びの右端に回す
 * （表示順を調整するためだけの判断。悩みタグ自体のデータ構造は変更しない）
 */
const HOBBY_CONCERN_IDS: readonly string[] = ['golf', 'run'];

// useQueries の combine はモジュールに置くと結果が変わらない限り同じ配列を返す（useMemo の依存を安定させるため）
const combineRankingDocs = (results: UseQueryResult<RankingDoc | null>[]) =>
  results.map((r) => r.data);

export default function HomeScreen() {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const profile = useProfileStore((s) => s.profile);
  const myCohort = profileCohort(profile);
  const signedIn = useSession((s) => s.status === 'signedIn');
  const blockedUids = useSession((s) => s.blockedUids);

  const concerns = useQuery(onboard.concernsQuery);
  const overall = useQuery(ranking.rankingQuery(rankingPaths.overall()));
  const cohortRanking = useQuery({
    ...ranking.rankingQuery(
      rankingPaths.cohort(myCohort ?? cohortKey('30s', 'm'), scopeKeys.overall()),
    ),
    enabled: myCohort != null,
  });
  const latest = useQuery(review.latestReviewsQuery(LATEST_REVIEW_COUNT));
  const columns = useQuery(column.columnsQuery);
  const concernRankingDocs = useQueries({
    queries: (concerns.data ?? []).map((c) => ranking.rankingQuery(rankingPaths.concern(c.id))),
    combine: combineRankingDocs,
  });

  // 画面を開いている間に見出しが切り替わらないよう、マウント時に一度だけ決める（購読もしない）
  const [showConcernGreeting] = useState(() =>
    shouldShowConcernGreeting(useProfileStore.getState().concernPromptLastShownAt),
  );
  useEffect(() => {
    if (showConcernGreeting) useProfileStore.getState().markConcernPromptShown();
  }, [showConcernGreeting]);

  // 近い人：n が足りるものを優先し、足りない分は総合評価で補う
  const nearRows = useMemo(() => {
    const near = (cohortRanking.data?.entries ?? [])
      .filter((e) => e.n >= COHORT_MIN_N)
      .slice(0, NEAR_COUNT)
      .map((entry) => ({ entry, near: true }));
    const used = new Set(near.map((r) => r.entry.itemId));
    const fill = (overall.data?.entries ?? [])
      .filter((e) => e.n >= COHORT_MIN_N && !used.has(e.itemId))
      .slice(0, NEAR_COUNT - near.length)
      .map((entry) => ({ entry, near: false }));
    return [...near, ...fill];
  }, [cohortRanking.data, overall.data]);

  const overallRows = useMemo(
    () => (overall.data?.entries ?? []).filter((e) => e.n >= COHORT_MIN_N).slice(0, OVERALL_COUNT),
    [overall.data],
  );

  // 本人が選んだ悩み（profile.goals）を先に並べ、空いた枠は選んでいない悩みの口コミが多い順で埋める
  const goals = profile?.goals;
  const concernRankings = useMemo(() => {
    const mine = new Set(goals ?? []);
    return (concerns.data ?? [])
      .flatMap((concern, i) => {
        const doc = concernRankingDocs[i];
        return doc && doc.totalN > 0 ? [{ concern, doc, mine: mine.has(concern.id) }] : [];
      })
      .sort((a, b) => Number(b.mine) - Number(a.mine) || b.doc.totalN - a.doc.totalN)
      .slice(0, CONCERN_RANKING_COUNT)
      .map(({ concern, doc, mine }) => ({
        concern,
        mine,
        rows: doc.entries
          .filter((e) => e.n >= COHORT_MIN_N)
          .slice(0, CONCERN_RANKING_ITEM_COUNT)
          .map((entry) => ({ entry })),
      }))
      .filter((r) => r.rows.length > 0);
  }, [concerns.data, concernRankingDocs, goals]);
  const hasMyConcernRanking = concernRankings.some((r) => r.mine);

  // 悩み・目的の並び：本人が選んだ悩み → 選んでいない悩み → 選んでいない趣味・スポーツ系。
  // 各グループの中は concerns.data の順（order 順）を保つ。趣味系でも本人が選んでいれば先頭側に出す
  const orderedConcerns = useMemo(() => {
    const all = concerns.data ?? [];
    const mine = new Set(goals ?? []);
    const isHobby = (id: string) => HOBBY_CONCERN_IDS.includes(id);
    return [
      ...all.filter((c) => mine.has(c.id)),
      ...all.filter((c) => !mine.has(c.id) && !isHobby(c.id)),
      ...all.filter((c) => !mine.has(c.id) && isHobby(c.id)),
    ];
  }, [concerns.data, goals]);

  const itemIds = useMemo(
    () => [
      ...nearRows.map((r) => r.entry.itemId),
      ...concernRankings.flatMap((r) => r.rows.map(({ entry }) => entry.itemId)),
      ...overallRows.map((e) => e.itemId),
      ...(latest.data ?? []).map((r) => r.itemId),
    ],
    [nearRows, concernRankings, overallRows, latest.data],
  );
  const items = useQuery(discover.itemsByIdsQuery(itemIds));

  const categoryIdOf = (itemId: string) => items.data?.get(itemId)?.categoryId;
  const goalName = (id: string) => concerns.data?.find((c) => c.id === id)?.name ?? id;

  const renderRows = (rows: { entry: RankingEntry; near?: boolean }[]) =>
    rows.map(({ entry, near }, i) => {
      const item = items.data?.get(entry.itemId);
      if (!item) return null;
      return (
        <RankingRow
          key={entry.itemId}
          rank={i + 1}
          item={item}
          score={entry.score}
          n={entry.n}
          solicitedN={entry.solicitedN}
          near={near}
          last={i === rows.length - 1}
        />
      );
    });

  const nearCount = nearRows.filter((r) => r.near).length;

  return (
    <View style={styles.root}>
      {/* スクロールの外に置いて、本文がスクロールしても常に上部に残るようにする */}
      <View style={styles.discover}>
        <Link href="/search" asChild>
          <Pressable
            style={styles.searchBox}
            accessibilityRole="button"
            accessibilityLabel="キーワード検索"
          >
            <Ionicons name="search" size={18} color={colors.inkMuted} />
            <Text style={styles.searchPlaceholder}>商品・サービス・専門家を検索</Text>
          </Pressable>
        </Link>
        <CategoryChipRow style={styles.bleedScroller} contentContainerStyle={styles.chipsContent} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + spacing.lg }]}
      >
        {/* 無料登録の案内（未ログインのときだけ出す） */}
        {!signedIn && (
          <Link href="/signup" asChild>
            <Pressable style={StyleSheet.flatten([styles.banner, elevation.card])}>
              <View style={styles.bannerBody}>
                <Text style={styles.bannerTitle}>無料登録で口コミを残す</Text>
                <Text style={styles.bannerText}>
                  使ったもの・通った場所が MY WELLNESS に残ります
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          </Link>
        )}

        <View style={styles.section}>
          <SectionHeader
            title={showConcernGreeting ? '最近どうですか？' : '悩み・目的から探す'}
            action={{ label: 'すべて', href: '/search' }}
          />
          <QueryState
            subject="悩み・目的"
            isPending={concerns.isPending}
            error={concerns.error}
            onRetry={() => void concerns.refetch()}
          />
          {concerns.data && (
            <ConcernGrid
              concerns={orderedConcerns}
              style={styles.bleedScroller}
              contentContainerStyle={styles.chipsContent}
            />
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="あなたと近い人が選んだもの"
            action={{ label: 'もっと見る', href: '/ranking' }}
          />
          {profile?.ageBand && profile.gender && cohortRanking.data ? (
            <Text style={styles.caption}>
              ● あなたと近い人（{AGE_BAND_LABELS[profile.ageBand]}・{GENDER_LABELS[profile.gender]}
              ）の口コミ {cohortRanking.data.totalN}件を集計 ／ {nearRows.length}件のうち{nearCount}
              件は近い人の評価を表示
              {nearCount < nearRows.length && '（ほかは近い人の口コミが5件未満のため総合評価）'}
            </Text>
          ) : (
            myCohort == null && (
              <Link href="/onboarding" style={styles.caption}>
                年代と性別を入れると、あなたと近い人の評価に切り替わります ›
              </Link>
            )
          )}
          <QueryState
            subject="ランキング"
            isPending={overall.isPending || (myCohort != null && cohortRanking.isPending)}
            error={overall.error ?? cohortRanking.error}
            onRetry={() => void overall.refetch()}
          />
          {nearRows.length > 0 && <View style={styles.list}>{renderRows(nearRows)}</View>}
        </View>

        {concernRankings.length > 0 && (
          <View style={styles.section}>
            <SectionHeader
              title="悩み別ランキング"
              note={hasMyConcernRanking ? 'あなたが選んだ悩みを中心に' : '口コミが多い悩みから'}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.bleedContent}
              style={styles.bleedScroller}
            >
              {concernRankings.map(({ concern, rows }) => (
                <ConcernRankingCard
                  key={concern.id}
                  concern={concern}
                  rows={rows}
                  items={items.data}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.section}>
          <SectionHeader title="総合ランキング" note="評価の高い順・毎週更新" />
          {overallRows.length > 0 && (
            <View style={styles.list}>{renderRows(overallRows.map((entry) => ({ entry })))}</View>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader title="ウェルネスコラム" note="COLUMN" />
          <QueryState
            subject="コラム"
            isPending={columns.isPending}
            error={columns.error}
            onRetry={() => void columns.refetch()}
          />
          {columns.data && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.bleedContent}
              style={styles.bleedScroller}
            >
              {columns.data.map((c) => (
                <ColumnCard key={c.id} column={c} />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeader title="新着の口コミ" action={{ label: 'もっと見る', href: '/reviews' }} />
          <QueryState
            subject="口コミ"
            isPending={latest.isPending}
            error={latest.error}
            onRetry={() => void latest.refetch()}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.bleedContent}
            style={styles.bleedScroller}
          >
            {withoutBlocked(latest.data ?? [], blockedUids).map((r) => (
              <View key={r.id} style={styles.reviewCardWrap}>
                <ReviewCard
                  review={r}
                  itemCategoryId={categoryIdOf(r.itemId)}
                  goalName={goalName}
                  near={
                    myCohort != null &&
                    cohortKey(r.authorSnapshot.ageBand, r.authorSnapshot.gender) === myCohort
                  }
                />
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: spacing.base,
    gap: spacing.xl,
  },
  // スクロールの外に固定する検索バー・カテゴリチップ
  discover: {
    gap: spacing.md,
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  // search.tsx の searchBox / searchInput と見た目をそろえる
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
  },
  searchPlaceholder: {
    ...typography.body,
    flex: 1,
    color: colors.inkMuted,
    paddingVertical: spacing.md,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.base,
  },
  bannerBody: {
    flex: 1,
    gap: 2,
  },
  bannerTitle: {
    ...typography.titleMd,
    color: colors.ink,
  },
  bannerText: {
    ...typography.caption,
    color: colors.inkMuted,
  },
  section: {},
  caption: {
    ...typography.caption,
    color: colors.inkMuted,
    marginBottom: spacing.sm,
  },
  list: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  // 横スクロールは親の余白を打ち消して画面端まで流す
  bleedScroller: {
    marginHorizontal: -spacing.base,
  },
  bleedContent: {
    paddingHorizontal: spacing.base,
    gap: spacing.md,
  },
  chipsContent: {
    paddingHorizontal: spacing.base,
  },
  // ReviewCard は幅を持たないので、横スクロールでは外側の View で幅を決める
  reviewCardWrap: {
    width: 320,
  },
});
