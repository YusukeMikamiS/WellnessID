/**
 * ダミーデータを本番 Firebase プロジェクト wellness-id-62d44 に入れるスクリプト
 *
 *   npm run seed:production              … wellness-id-62d44（本番）の Firestore に書き込む
 *   npm run seed:production -- --dry-run … 書き込まずに、件数と検証結果だけを表示する
 *
 * 【注意】本番 Firebase プロジェクトに書き込む。
 * 表示確認・QA 目的の一時的なダミーデータであり、実際のストア公開前には
 * 対になる cleanup-production.mts（npm run cleanup:production）で必ず削除すること。
 *
 * seed-wellnessidtest.mts を本番向けに作り替えたもの。生成ロジックは generate.mts / aggregate.mts をそのまま使う。
 *
 * 【安全装置】
 * - 認証情報は .secrets/wellness-id-62d44-serviceAccount.json だけを使う（中身は表示しない）
 * - その project_id が厳密に "wellness-id-62d44" でなければ書き込まない（他プロジェクトへの誤投入を防ぐ）
 * - Emulator 向けの環境変数が残っていたら止める（意図しない接続先に書かないため）
 *
 * 書き込むのは表示確認に必要な公開コレクションだけ。users / favorites と Auth ユーザーは作らない
 * （口コミの表示は authorSnapshot のコピーで完結し、他人の users/{uid} はアプリから読まないため）。
 * 既存のドキュメントは消さずに上書きする（set）。
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildCategories,
  buildItemDocs,
  buildProDetails,
  buildRankings,
  buildReviewIndex,
  buildServiceDetails,
} from './aggregate.mts';
import { generateSeedData } from './generate.mts';
import { verifySeed } from './verify.mts';

const EXPECTED_PROJECT_ID = 'wellness-id-62d44';
const PROJECT_LABEL = `${EXPECTED_PROJECT_ID}（本番）`;
const CREDENTIAL_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../.secrets/wellness-id-62d44-serviceAccount.json',
);

const dryRun = process.argv.slice(2).includes('--dry-run');

function log(message: string) {
  process.stdout.write(`${message}\n`);
}

function build() {
  const data = generateSeedData();
  const items = buildItemDocs(data.items, data.reviews);
  const writes = new Map<string, object>();
  const set = (path: string, doc: object) => writes.set(path, doc);

  for (const c of data.concerns) set(`concerns/${c.id}`, c);
  for (const c of buildCategories()) set(`categories/${c.id}`, c);
  for (const it of items) set(`items/${it.id}`, it);
  for (const r of data.reviews) set(`items/${r.itemId}/reviews/${r.id}`, r);
  for (const d of buildServiceDetails(data.items)) set(`serviceDetails/${d.itemId}`, d);
  for (const d of buildProDetails(data.items)) set(`proDetails/${d.itemId}`, d);
  for (const e of buildReviewIndex(items, data.reviews)) set(`reviews_index/${e.id}`, e);
  for (const c of data.columns) set(`columns/${c.id}`, c);
  for (const n of data.notices) set(`notices/${n.id}`, n);
  for (const [path, doc] of buildRankings(
    items,
    data.concerns.map((c) => c.id),
  ))
    set(path, doc);

  return { data, items, writes };
}

function printSummary(writes: Map<string, object>) {
  const byCollection = new Map<string, number>();
  for (const path of writes.keys()) {
    const key = path
      .split('/')
      .filter((_, i) => i % 2 === 0)
      .join('/*/');
    byCollection.set(key, (byCollection.get(key) ?? 0) + 1);
  }
  log(`■ ${PROJECT_LABEL} に書き込むドキュメント`);
  for (const [key, count] of [...byCollection].sort()) log(`  ${key.padEnd(34)} ${count}`);
  log(`  合計 ${writes.size}`);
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
      `サービスアカウントの project_id が ${EXPECTED_PROJECT_ID} ではありません。書き込みを中止しました。`,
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

async function main() {
  for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    if (process.env[name]) {
      throw new Error(`${name} が設定されています。外してから実行してください。`);
    }
  }
  const credential = loadCredential();

  const built = build();
  printSummary(built.writes);

  const results = verifySeed(built.data, built.items);
  log('■ 検証');
  for (const r of results) log(`  ${r.ok ? 'OK ' : 'NG '} ${r.label}：${r.detail}`);
  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0)
    throw new Error(`検証に失敗した項目があります（${failed.length}件）。書き込みを中止しました。`);

  if (dryRun) {
    log(`■ --dry-run のため、${PROJECT_LABEL} には書き込んでいません`);
    return;
  }

  const { cert, initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const app = initializeApp(
    { credential: cert(credential), projectId: EXPECTED_PROJECT_ID },
    'seed-production',
  );
  const db = getFirestore(app);
  db.settings({ ignoreUndefinedProperties: true });

  log(`■ ${PROJECT_LABEL} に書き込みます`);
  const writer = db.bulkWriter();
  let failures = 0;
  writer.onWriteError((error) => {
    failures += 1;
    console.error(`  書き込み失敗：${error.documentRef.path}（${error.code}）`);
    return false;
  });
  for (const [path, doc] of built.writes) void writer.set(db.doc(path), doc);
  await writer.close();
  if (failures > 0) throw new Error(`${failures}件の書き込みに失敗しました。`);
  log(`■ 完了：${built.writes.size}件を書き込みました`);
  log('  ※ ストア公開前に npm run cleanup:production でダミーデータを削除すること');

  // 書き込み後の確認（件数集計クエリ）
  const expected = { concerns: built.data.concerns.length, items: built.items.length };
  log('■ 書き込み後の確認');
  for (const [name, want] of Object.entries(expected)) {
    const snapshot = await db.collection(name).count().get();
    const got = snapshot.data().count;
    log(`  ${got === want ? 'OK ' : 'NG '} ${name}：${got}件（想定 ${want}）`);
    if (got !== want) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
