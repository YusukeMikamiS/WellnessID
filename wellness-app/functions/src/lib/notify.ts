/**
 * 運営への通知（Slack Incoming Webhook 互換）
 *
 * REPORT_NOTIFY_WEBHOOK_URL（functions/.env.<project>）が未設定の間は何もしない。
 * Webhook URL を用意できたら、その環境変数に設定するだけで通知が有効になる
 * （RAKUTEN_APP_ID と同じ、未設定ならスキップする方式。updateRakutenPrices.ts 参照）。
 */

import { logger } from 'firebase-functions/v2';

export async function notifySlack(text: string): Promise<void> {
  const url = process.env.REPORT_NOTIFY_WEBHOOK_URL;
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      logger.warn('運営への通知に失敗しました', { status: res.status });
    }
  } catch (e) {
    // 通知の失敗で呼び出し元の本処理（通報の保存など）を止めない
    logger.warn('運営への通知でエラーが発生しました', { error: String(e) });
  }
}
