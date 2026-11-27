/**
 * テスト用 Firebase プロジェクト wellnessidtest の Auth ユーザーに、Custom Claims の role: 'free' を後付けするスクリプト
 *
 *   npm run backfill:wellnessidtest-claims        … ドライラン。対象ユーザーの一覧と件数だけを表示する
 *   npm run backfill:wellnessidtest-claims:apply  … 対象ユーザーに role: 'free' を実際に付与する
 *
 * wellnessidtest では作成時（2026-10-06）から 2026-11-17 まで、サービスアカウントの権限不足で
 * onUserCreated（functions/src/account/claims.ts）が失敗していた。その間にサインアップしたユーザーには
 * role が付いていないため、ここで一括して付ける。既に role があるユーザーには触らない。
 *
 * 【安全装置】
 * - 既定はドライラン。書き込むには --apply を明示する（seed-wellnessidtest.mts とは逆に、安全側を既定にする）
 * - 認証情報は .secrets/wellnessidtest-serviceAccount.json だけを使う（中身は表示しない）
 * - その project_id が厳密に "wellnessidtest" でなければ実行しない（本番への誤操作を防ぐ）
 * - Emulator 向けの環境変数が残っていたら止める（意図しない接続先に書かないため）
 * - 既存の Custom Claims はスプレッドで引き継ぎ、role 以外のクレームを壊さない
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const EXPECTED_PROJECT_ID = 'wellnessidtest';
const CREDENTIAL_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../.secrets/wellnessidtest-serviceAccount.json',
);
const PAGE_SIZE = 1000;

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

interface Target {
  uid: string;
  email: string | undefined;
  claims: Record<string, unknown>;
}

async function main() {
  for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    if (process.env[name]) {
      throw new Error(`${name} が設定されています。外してから実行してください。`);
    }
  }
  const credential = loadCredential();

  const app = initializeApp(
    { credential: cert(credential), projectId: EXPECTED_PROJECT_ID },
    'backfill-role-claims-wellnessidtest',
  );
  const auth = getAuth(app);

  const targets: Target[] = [];
  let total = 0;
  let skipped = 0;
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(PAGE_SIZE, pageToken);
    for (const user of page.users) {
      total += 1;
      if (user.customClaims?.role) {
        skipped += 1;
        continue;
      }
      targets.push({ uid: user.uid, email: user.email, claims: user.customClaims ?? {} });
    }
    pageToken = page.pageToken;
  } while (pageToken);

  log(`■ ${EXPECTED_PROJECT_ID} の Auth ユーザー`);
  log(`  全体：${total}件`);
  log(`  既にroleあり（スキップ）：${skipped}件`);
  log(`  バックフィル対象：${targets.length}件`);
  if (targets.length > 0) {
    log('■ バックフィル対象');
    for (const t of targets) log(`  ${t.uid}${t.email ? `（${t.email}）` : ''}`);
  }

  if (!apply) {
    log(`■ ドライランのため、${EXPECTED_PROJECT_ID} には書き込んでいません（書き込むには --apply）`);
    return;
  }
  if (targets.length === 0) {
    log('■ 対象がないため、書き込みは行いませんでした');
    return;
  }

  log(`■ ${EXPECTED_PROJECT_ID} に role: 'free' を付与します`);
  let succeeded = 0;
  let failed = 0;
  for (const t of targets) {
    try {
      await auth.setCustomUserClaims(t.uid, { ...t.claims, role: 'free' });
      succeeded += 1;
      log(`  OK  ${t.uid}：role: 'free' を付与しました`);
    } catch (error: unknown) {
      failed += 1;
      log(`  NG  ${t.uid}：${error instanceof Error ? error.message : String(error)}`);
    }
  }

  log('■ 結果');
  log(`  成功：${succeeded}件`);
  log(`  失敗：${failed}件`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
