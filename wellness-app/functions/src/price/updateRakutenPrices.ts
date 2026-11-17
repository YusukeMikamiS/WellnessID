/**
 * 商品の楽天市場価格の毎日更新
 *
 * - dailyRakutenPrices … 毎日 3:00（日本時間）に Cloud Scheduler から実行する
 *
 * 楽天ウェブサービスのアプリケーションID（環境変数 RAKUTEN_APP_ID）が無いときは、
 * 何もせずに正常終了する（未登録のままデプロイしても失敗・再試行ループにしないため）。
 * Amazon の価格は扱わない（Item.rakutenPrice の注記）。
 *
 * ⚠️ 人が必ずレビューする箇所（CLAUDE.md §9）。
 */

import { FieldValue } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions/v2';
import { onSchedule } from 'firebase-functions/v2/scheduler';

import type { Item } from '../../../app/src/types';
import { db, REGION } from '../lib/admin';

const SEARCH_ENDPOINT = 'https://app.rakuten.co.jp/services/api/IchibaItem/Search/20220601';
// 楽天ウェブサービスの利用制限は、1アプリIDあたり毎秒1リクエストまで
const REQUEST_INTERVAL_MS = 1100;

export interface PriceUpdateResult {
  /** アプリケーションIDが無く、何もしなかった */
  skipped: boolean;
  /** 楽天APIに問い合わせた商品の数 */
  checked: number;
  updated: number;
  /** 楽天で見つからなかった（販売終了・在庫切れ）ので価格を消した数 */
  cleared: number;
  failed: number;
}

/**
 * 楽天の商品ページURL（https://item.rakuten.co.jp/{店舗}/{商品}/）から、
 * 商品検索APIの itemCode（{店舗}:{商品}）を作る。それ以外のURLは null。
 */
export function rakutenItemCode(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname !== 'item.rakuten.co.jp') return null;
    const [shop, item] = u.pathname.split('/').filter(Boolean);
    return shop && item ? `${shop}:${item}` : null;
  } catch {
    return null;
  }
}

async function fetchRakutenPrice(appId: string, itemCode: string): Promise<number | null> {
  const params = new URLSearchParams({
    applicationId: appId,
    itemCode,
    hits: '1',
    formatVersion: '2',
    elements: 'itemCode,itemPrice',
  });
  const res = await fetch(`${SEARCH_ENDPOINT}?${params.toString()}`);
  if (!res.ok) throw new Error(`楽天商品検索APIがエラーを返しました（HTTP ${res.status}）`);
  const body = (await res.json()) as { Items?: { itemPrice?: unknown }[] };
  const price = body.Items?.[0]?.itemPrice;
  return typeof price === 'number' ? price : null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 楽天の商品URLを持つ掲載中の商品について、価格を取り直して items に書く */
export async function updateRakutenPrices(
  appId: string | undefined,
  now = Date.now(),
): Promise<PriceUpdateResult> {
  const result: PriceUpdateResult = {
    skipped: false,
    checked: 0,
    updated: 0,
    cleared: 0,
    failed: 0,
  };
  if (!appId) return { ...result, skipped: true };

  const snap = await db.collection('items').where('kind', '==', 'product').get();
  for (const doc of snap.docs) {
    const item = doc.data() as Omit<Item, 'id'>;
    const url = item.externalLinks?.rakuten;
    const itemCode = item.published && url ? rakutenItemCode(url) : null;
    if (!itemCode) continue;

    if (result.checked > 0) await sleep(REQUEST_INTERVAL_MS);
    result.checked += 1;
    try {
      const price = await fetchRakutenPrice(appId, itemCode);
      if (price == null) {
        await doc.ref.update({
          rakutenPrice: FieldValue.delete(),
          priceUpdatedAt: FieldValue.delete(),
        });
        result.cleared += 1;
      } else {
        await doc.ref.update({ rakutenPrice: price, priceUpdatedAt: now });
        result.updated += 1;
      }
    } catch (e) {
      // 1件の失敗で全体を止めない。前回の価格と確認日はそのまま残る
      result.failed += 1;
      logger.warn('楽天の価格を取得できませんでした', {
        itemId: doc.id,
        itemCode,
        error: String(e),
      });
    }
  }
  return result;
}

export const dailyRakutenPrices = onSchedule(
  { schedule: 'every day 03:00', timeZone: 'Asia/Tokyo', region: REGION, timeoutSeconds: 540 },
  async () => {
    const result = await updateRakutenPrices(process.env.RAKUTEN_APP_ID);
    if (result.skipped) {
      logger.info('RAKUTEN_APP_ID が未設定のため、楽天の価格更新をスキップしました');
      return;
    }
    logger.info('楽天の価格を更新しました', result);
  },
);
