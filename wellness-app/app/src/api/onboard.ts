/**
 * オンボーディング・悩みタグまわりのデータアクセス
 *
 * 企画書 Rev.3 ⑫：getConcerns / estimateCohort ★Callable
 */

import { queryOptions } from '@tanstack/react-query';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import type { AgeBand, CohortEstimate, Concern, Gender } from '@/types';

import { db, functions } from './firebase';

/** 悩み・目的タグの一覧（表示順） */
export async function getConcerns(): Promise<Concern[]> {
  const snapshot = await getDocs(query(collection(db(), 'concerns'), orderBy('order')));
  return snapshot.docs.map((doc) => ({ ...(doc.data() as Omit<Concern, 'id'>), id: doc.id }));
}

/** 画面からは useQuery(concernsQuery) で使う。マスタなので長めにキャッシュする */
export const concernsQuery = queryOptions({
  queryKey: ['concerns'],
  queryFn: getConcerns,
  staleTime: 60 * 60 * 1000,
  // 接続できないとき（Emulator 未起動など）に長く待たせない
  retry: 1,
});

/**
 * オンボーディングのステップ3「あなたと近い人は◯人」（Callable：estimateCohort ★）
 * 同じ年代・性別のユーザー数を返す。未登録（会員登録の前）でも呼べる。
 */
export async function estimateCohort(ageBand: AgeBand, gender: Gender): Promise<CohortEstimate> {
  const call = httpsCallable<{ ageBand: AgeBand; gender: Gender }, CohortEstimate>(
    functions(),
    'estimateCohort',
  );
  const result = await call({ ageBand, gender });
  return result.data;
}

export const cohortEstimateQuery = (ageBand: AgeBand, gender: Gender) =>
  queryOptions({
    queryKey: ['cohortEstimate', ageBand, gender],
    queryFn: () => estimateCohort(ageBand, gender),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
