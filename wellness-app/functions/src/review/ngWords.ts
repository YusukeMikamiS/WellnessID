/**
 * NGワードの検証（CLAUDE.md §7.3-4）
 *
 * ここで自動ブロックしているのは「連絡先・外部への誘導」（規約 第8条8号）など、
 * 誤判定のリスクが低く機械的に検知できるものだけ。
 *
 * 誹謗中傷・虚偽／誇張・薬機法に抵触するおそれのある効能の断定表現などは、
 * 正当な口コミとの線引きが難しく自動ブロックには向かないため、ここでは扱わない。
 * それらは docs/legal/review_guideline_draft.md（口コミ投稿ガイドライン）に判断基準を示し、
 * 通報（reportReview）を受けた運営が個別に確認・対応する運用にする（CLAUDE.md §8 の追加ルール2）。
 */

const NG_PATTERNS: readonly RegExp[] = [
  // 電話番号
  /\b0\d{1,4}-\d{1,4}-\d{3,4}\b/,
  // メールアドレス
  /[\w.+-]+@[\w-]+\.[\w.-]+/,
  // URL（外部サイトへの直接誘導）
  /https?:\/\/\S+/i,
  // チャットアプリ・SNSのID／アカウントへの言及
  /(?:LINE|ライン)\s*(?:ID|ＩＤ)/i,
  /(?:Twitter|X|ツイッター|Instagram|インスタ(?:グラム)?|Discord|ディスコード|WhatsApp|カカオ(?:トーク)?|KakaoTalk|WeChat|微信)の?\s*(?:ID|ＩＤ|アカウント)/i,
  // SNSのユーザー名表記（@username）。メールアドレスは配列の前のパターンで先に検知されるため、
  // ここに来るのはメール形式ではない @handle だけになる
  /@[A-Za-z0-9_]{3,15}\b/,
];

/** NGワードが含まれていれば、その部分を返す。なければ null */
export function findNgWord(text: string): string | null {
  for (const pattern of NG_PATTERNS) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}
