/**
 * seed-production.mts で本番 Firebase プロジェクト wellness-id-62d44 に入れたダミーデータを削除するスクリプト
 *
 *   npm run cleanup:production        … ドライラン。削除対象の件数だけを表示し、何も消さない
 *   npm run cleanup:production:apply  … 削除対象の7コレクションを実際に削除する
 *
 * 【削除するもの（これだけ）】
 *   items（配下の reviews / likes サブコレクションを含む）／ serviceDetails ／ proDetails ／
 *   reviews_index ／ columns ／ notices ／ rankings（byKind / byCategory / byConcern / byCohort 配下のツリー全体）
 *
 * 【絶対に触らないもの】
 * - concerns   … 悩み・目的タグ14件は実仕様の確定マスタデータなので残す
 * - categories … カテゴリ15件も同様に残す
 * - users とそのサブコレクション（favorites 等）
 * - Firebase Authentication のユーザーと Custom Claims
 * - Cloud Storage のファイル
 * 実装上も、上記には参照すら作らない（削除は TARGET_COLLECTIONS の各コレクション参照に対してだけ行う）。
 *
 * 【安全装置】
 * - 既定はドライラン。削除するには --apply を明示する
 * - 認証情報は .secrets/wellness-id-62d44-serviceAccount.json だけを使う（中身は表示しない）
 * - その project_id が厳密に "wellness-id-62d44" でなければ実行しない。このファイルは本番専用で、
 *   誤って他プロジェクトの鍵をこのファイル名で置いても、project_id のチェックで弾かれる
 *   （initializeApp にも同じ projectId を明示して渡す）
 * - Emulator 向けの環境変数が残っていたら止める（意図しない接続先を消さないため）
 * - 削除後に同じ件数集計をやり直し、すべて0件になったことを確かめる
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { type Firestore, type Query, getFirestore } from 'firebase-admin/firestore';

const EXPECTED_PROJECT_ID = 'wellness-id-62d44';
const PROJECT_LABEL = `${EXPECTED_PROJECT_ID}（本番）`;
const CREDENTIAL_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../.secrets/wellness-id-62d44-serviceAccount.json',
);

/** 削除対象。ここに concerns / categories / users を足さないこと */
const TARGET_COLLECTIONS = [
  'items',
  'serviceDetails',
  'proDetails',
  'reviews_index',
  'columns',
  'notices',
  'rankings',
] as const;

const apply = process.argv.slice(2).includes('--apply');

function log(message: string) {
  process.stdout.write(`${message}\n`);
}

interface ServiceAccount {
  project_id?: unknown;
  client_email?: unknown;
  private_key?: unknown;
}

/** 認証情報を読み、project_id を確かめる。中身は表示しない */
function loadCredential(): { projectId: string; clientEmail: string; privateKey: string } {
  let parsed: ServiceAccount;
  try {
    parsed = JSON.parse(readFileSync(CREDENTIAL_PATH, 'utf8')) as ServiceAccount;
  } catch {
    throw new Error('サービスアカウントキー（.secrets/）を読み込めませんでした。');
  }
  if (parsed.project_id !== EXPECTED_PROJECT_ID) {
    throw new Error(
      `サービスアカウントの project_id が ${EXPECTED_PROJECT_ID} ではありません。処理を中止しました。`,
    );
  }
  if (typeof parsed.client_email !== 'string' || typeof parsed.private_key !== 'string') {
    throw new Error('サービスアカウントキーの形式が正しくありません。');
  }
  return {
    projectId: parsed.project_id,
    clientEmail: parsed.client_email,
    privateKey: parsed.private_key,
  };
}

/**
 * 件数を数える対象。7コレクションの直下に加え、サブコレクションも内訳として数える
 * （rankings/byKind などは中身のないドキュメントなので、直下の count() だけでは残りが見えないため）。
 * collectionGroup は読み取り（件数集計）にだけ使う。reviews / likes / scopes は
 * 上記ツリーの中にしか存在しない名前。concerns は最上位のマスタと衝突するため collectionGroup にしない。
 */
function countTargets(db: Firestore): [string, Query][] {
  return [
    ...TARGET_COLLECTIONS.map((name): [string, Query] => [name, db.collection(name)]),
    ['items/*/reviews', db.collectionGroup('reviews')],
    ['items/*/reviews/*/likes', db.collectionGroup('likes')],
    ['rankings/byKind/kinds', db.collection('rankings/byKind/kinds')],
    ['rankings/byCategory/categories', db.collection('rankings/byCategory/categories')],
    ['rankings/byConcern/concerns', db.collection('rankings/byConcern/concerns')],
    ['rankings/byCohort/cohorts/*/scopes', db.collectionGroup('scopes')],
  ];
}

async function countAll(db: Firestore): Promise<[string, number][]> {
  const counts: [string, number][] = [];
  for (const [label, query] of countTargets(db)) {
    const snapshot = await query.count().get();
    counts.push([label, snapshot.data().count]);
  }
  return counts;
}

async function main() {
  for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    if (process.env[name]) {
      throw new Error(`${name} が設定されています。外してから実行してください。`);
    }
  }
  const credential = loadCredential();

  log(
    `■ このスクリプトが触るのは ${TARGET_COLLECTIONS.join(' / ')} の7コレクションのみで、` +
      'concerns / categories / users / Auth / Storage には一切触れません',
  );

  const app = initializeApp(
    { credential: cert(credential), projectId: EXPECTED_PROJECT_ID },
    'cleanup-production',
  );
  const db = getFirestore(app);

  log(`■ ${PROJECT_LABEL} の削除対象`);
  for (const [label, count] of await countAll(db)) log(`  ${label.padEnd(34)} ${count}`);

  if (!apply) {
    log(`■ ドライランのため、${PROJECT_LABEL} からは何も削除していません（削除するには --apply）`);
    return;
  }

  log(`■ ${PROJECT_LABEL} から削除します`);
  for (const name of TARGET_COLLECTIONS) {
    await db.recursiveDelete(db.collection(name));
    log(`  削除しました：${name}`);
  }

  log('■ 削除後の確認');
  let remaining = 0;
  for (const [label, count] of await countAll(db)) {
    log(`  ${count === 0 ? 'OK ' : 'NG '} ${label}：${count}件`);
    remaining += count;
  }
  if (remaining > 0) {
    process.exitCode = 1;
    log('■ 削除しきれなかったドキュメントがあります');
    return;
  }
  log('■ 完了：削除対象はすべて0件になりました');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
