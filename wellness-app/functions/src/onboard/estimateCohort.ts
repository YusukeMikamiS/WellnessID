/**
 * コホート推定（Callable：estimateCohort）
 *
 * 企画書 Rev.3 ⑫：オンボーディング完了時に「あなたと近い人は◯人」をその場で返す。
 * 未登録（会員登録の前）の状態でも呼ぶため、認証は必須にしない。
 *
 * users/{uid} は本人のみ読取（firestore.rules）なので、他人を含めた人数の集計は
 * クライアントから直接できない。Admin SDK を使う Callable に分けている理由はこれ。
 */

import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { type CohortEstimate, cohortEstimateInputSchema, cohortKey } from '../../../app/src/types';
import { db, REGION } from '../lib/admin';

export const estimateCohort = onCall(
  { region: REGION, invoker: 'public' },
  async (request): Promise<CohortEstimate> => {
    const parsed = cohortEstimateInputSchema.safeParse(request.data);
    if (!parsed.success) {
      throw new HttpsError(
        'invalid-argument',
        parsed.error.issues[0]?.message ?? '入力内容を確認してください。',
      );
    }
    const { ageBand, gender } = parsed.data;

    const snapshot = await db
      .collection('users')
      .where('ageBand', '==', ageBand)
      .where('gender', '==', gender)
      .count()
      .get();

    return { cohortKey: cohortKey(ageBand, gender), n: snapshot.data().count };
  },
);
