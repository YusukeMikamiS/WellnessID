# 進捗・課題メモ

> 日々の進捗と未解決課題をここに置く。プロジェクト完了後は削除予定の一時ファイル。

## 2026-10-06

### Firebase テスト環境（`wellnessidtest`）

セットアップ自体は大筋完了（Firestore・Authentication・Storage・Functionsデプロイ・予算アラート・admin Custom Claims等）。

**未解決の課題**：callable Functions 6つ（`postReview` / `deleteAccount` / `deleteReview` / `reportReview` / `toggleLike` / `rebuildRankings`）に `allUsers` への `roles/run.invoker` 権限が付与されておらず、未認証HTTPSリクエストで `403 Forbidden`（Googleフロントエンドのエラーページ＝IAMレベルの拒否）が返る。アプリから一切呼び出せない状態。

- 原因の見立て：`wellnessidtest` が会社（乙）のGoogle Workspace組織配下のプロジェクトのため、組織ポリシー「Domain Restricted Sharing」（`iam.allowedPolicyMemberDomains`）により `allUsers` へのIAM付与がデフォルトでブロックされている可能性が高い。Firebase CLIの`deploy`はinvoker権限の付与だけ黙って失敗していたとみられる。
- 対応方針：`iam.allowedPolicyMemberDomains` には特定プリンシパルだけの例外設定が無いため、**プロジェクト単位でポリシーを上書き（無効化）する**方針に決定。
- 現状（2026-10-07）：`roles/orgpolicy.policyAdmin` は**組織レベルでしか付与できないロール**と判明（プロジェクト単位でのバインドは `INVALID_ARGUMENT: Role roles/orgpolicy.policyAdmin is not supported for this resource` でエラーになる）。「プロジェクト限定で権限委譲する」方針は不可と判明したため撤回。
- 方針変更：権限委譲ではなく、**既に組織ポリシー権限を持つ社内GCP管理者に、以下のコマンドを直接実行してもらう**方式に変更。
  ```bash
  cat > policy.yaml << 'EOF'
  name: projects/wellnessidtest/policies/iam.allowedPolicyMemberDomains
  spec:
    rules:
    - allowAll: true
  EOF
  gcloud org-policies set-policy policy.yaml
  ```
  （コンソールUIの「組織のポリシー」画面ではこの制約に「すべて許可」の選択肢が出ないため、gcloud必須）
  - 完了後の手順：6つのCallable Functions（`postReview` / `deleteAccount` / `deleteReview` / `reportReview` / `toggleLike` / `rebuildRankings`）に `allUsers` / `roles/run.invoker` を再付与
  - ✅ 公開前チェック完了（2026-10-07）：6つ全ての関数を確認済み。`postReview`/`deleteReview`/`reportReview`/`toggleLike`/`deleteAccount`は`request.auth.uid`必須＋本人確認済み。`rebuildRankings`は`token.admin !== true`で運営以外を拒否する実装が既にある（`functions/src/ranking/weekly.ts`）。コード変更不要、`allUsers`付与して問題ない。

### Firebase 本番環境（`wellness-id-62d44`、甲所有）

こちらは編集者権限のみのため、以下が甲への依頼待ちで未着手。

- Firestore作成（ネイティブモード）
- Blazeプランへの変更
- （以降、テスト用で済ませた）Authentication有効化・Storage有効化・Functionsデプロイ・本番用の予算アラート設定 等

### TestFlight配信準備

- ✅ 完了（2026-10-07）：`eas.json` の `preview`/`production` プロファイルを `wellnessidtest` のFirebase設定値に紐付け済み。
  - `eas.json` には値を直書きせず `"environment": "preview"` / `"environment": "production"` の参照のみ（直書き版は一度コミットしたがpushが資格情報漏洩チェックでブロックされたため、ローカルでコミットを作り直して修正版だけをpush済み）
  - EAS Environment Variablesに7変数を登録済み（`EXPO_PUBLIC_FIREBASE_API_KEY` は visibility=sensitive、他はplaintext）：`EXPO_PUBLIC_USE_FIREBASE_EMULATOR` / `EXPO_PUBLIC_FIREBASE_API_KEY` / `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` / `EXPO_PUBLIC_FIREBASE_PROJECT_ID` / `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` / `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` / `EXPO_PUBLIC_FIREBASE_APP_ID`
  - EASプロジェクトを新規作成・リンク済み：`@stechmikami/wellness-id`（`app.json` に `extra.eas.projectId` / `owner` が追加された。要コミット）
- 未実施：実際のEAS Build実行（`eas build --profile preview`）での動作確認。`wellnessidtest` のCallable Functions `allUsers` 許可が下りてから試すのが良い（それまではFunctions呼び出しが403になる）
- ⚠️ 未確認の懸念（2026-10-07）：**Apple Developer Programのアカウント・証明書設定がこのプロジェクトに一切無い**（`eas.json` の `submit` は空、`app.json` にApple Team情報なし）。TestFlight配信には別途これが必要。登録済みかどうか未確認のまま。

### スケジュール（`README.md` §7より）

| 日付 | 内容 |
|---|---|
| 9/30 | 要件定義おわり・甲の承認（M1、完了） |
| **10/10** | 設計レビューおわり（M2） |
| **10/17** | TestFlightに配信できる状態にする（M3） |
| 11/13 | 機能ぜんぶ完成（M4） |
| 11/20 | 機能追加の締め切り |
| 11/30 | 納品・iOS審査提出 |

2026-10-07時点の見立て：コード・EAS設定面はM3（10/17）に間に合う規模。残るブロッカーは（1）社内GCP管理者の組織ポリシー対応待ち、（2）Apple Developer Program側の準備状況が未確認、の2点。

## 2026-10-07

### Firebase テスト環境（`wellnessidtest`）：組織ポリシー対応の続き

6つのCallable Functions（`postReview` / `deleteAccount` / `deleteReview` / `reportReview` / `toggleLike` / `rebuildRankings`）の `allUsers` invoker権限が組織ポリシー `iam.allowedPolicyMemberDomains`（Domain Restricted Sharing）でブロックされている問題（2026-10-06時点で既知）の解消を試みた。

- `wellnessidtest` は組織ID `1051903957221`（Cloud Identity顧客ID `C00x9gybd`）の配下にあることを確認（`gcloud projects describe wellnessidtest --format="value(parent)"`）。組織管理されていない可能性は否定された。
- `y.mikami@stechco.net` にはプロジェクトレベル・組織レベルどちらでも `orgpolicy.policies.create` 権限がなく、`gcloud org-policies set-policy` が `PERMISSION_DENIED` になることを確認。
- IAMポリシートラブルシューターでも「不足している権限をすべて含む単独の事前定義ロールはない」と表示。このアカウントも、想定していた「社内GCP管理者」も、組織レベルの権限を持っていないことが判明。
- 方針変更：組織がGoogle Workspace（stechco.net）のCloud Identityに紐づいているため、Workspaceの特権管理者（Super Admin）なら組織レベルのIAM操作ができる可能性が高いと判断。Super Adminに直接 `gcloud org-policies set-policy` を実行してもらう方針に切り替えた（依頼文は作成済み）。
- Super Admin側での実行結果：
  - `policy.json`（JSON形式）で `Unable to parse file: Expecting property name enclosed in double quotes` エラー。コピー＆ペーストでダブルクォートがスマートクォートに変換された可能性を疑った。
  - ダブルクォートを使わないYAML形式（`printf` で生成）に切り替えて再実行したが、こちらもエラー（エラー文は未取得）。原因未特定のまま本日は中断。

**未解決の課題（持ち越し）**：

- Super Adminでの `gcloud org-policies set-policy policy.yaml` 実行時のエラー原因が未特定。次回、実際のエラーメッセージと `cat -A policy.yaml`（隠れ文字の確認）の結果を取得して切り分ける。
- 上記が解決し `allowAll: true` が適用できたら、6つのCallable Functionsへの `allUsers` / `roles/run.invoker` 再付与（`gcloud functions add-invoker-policy-binding` または `firebase deploy --only functions`）に進む。

## 2026-10-13

### Firebase テスト環境（`wellnessidtest`）：組織ポリシー対応・完了

Super Admin側で組織ポリシー `iam.allowedPolicyMemberDomains` の変更に成功したとの報告を受け、6つのCallable Functionsへの `allUsers` invoker権限付与を完了させた。

- 作業環境（`C:\dev\WellnessID`）には gcloud CLI が入っておらず、Firebase CLI の認証も切れていたため、`firebase login --reauth` で再ログインしてから作業。
- 単純な `firebase deploy --only functions` では「コード変更なし」として全関数がデプロイをスキップし、IAM設定も素通りされることが判明。これを受けて6つの `onCall` にそれぞれ `invoker: 'public'` を明示する変更を加え（`functions/src/review/*.ts` / `functions/src/ranking/weekly.ts` / `functions/src/account/deleteAccount.ts`）、コードに差分を作って再デプロイを試みた。
- それでも未認証アクセスは `403 Forbidden`（Googleフロントエンドのエラー）のままだった。`--debug` でログを確認し、**firebase-tools（`lib/deploy/functions/release/fabricator.js` の `updateV2Function`）には、Callable Functionsの`invoker`設定を「更新デプロイ」時に再適用する処理が存在しない**ことが判明（`createV2Function` にしかその分岐がない）。これがPROGRESS.md記載の「deployがinvoker付与だけ黙って失敗する」現象の真因で、組織ポリシーとは別にfirebase-tools側の既知の制約だった。
- 対応：6つの関数を `firebase functions:delete` で一旦削除し、`firebase deploy` で再作成（関数はステートレスなのでデータ影響なし）。再作成時は `createV2Function` 経路を通るため、`run.googleapis.com/.../setIamPolicy` が `{"role":"roles/run.invoker","members":["allUsers"]}` で正常に呼ばれ、200で成功したことを `--debug` ログで確認。
- 最終確認：`curl` で6関数すべてに未認証でPOSTし、IAMレベルの403ではなく各関数内部の認証チェック（`UNAUTHENTICATED` 401 / `rebuildRankings` のみ運営チェックで403）がJSONで返ることを確認。**組織ポリシー起因の問題は解消**。
- `invoker: 'public'` のオプション自体は firebase-functions v2 のデフォルト挙動と同じ（callable関数は元々 `public` がデフォルト）だが、将来また「コード変更なしで更新スキップ→invoker未設定のまま」のような事態が起きたときに気づきやすくするため、明示指定のまま残した。

**次にやること**：

- `wellnessidtest` のCallable Functions呼び出しがアプリから成功するか確認（Emulatorではなく実デプロイ環境で）。
- 確認が取れ次第、TestFlight配信準備（`eas build --profile preview`）に進む。

### Apple Developer Program登録状況：確認着手・未完了

M3（10/17 TestFlight配信）の最大の不確定要素（`app/app.json` にApple Team情報なし、`app/eas.json` の `submit.production` が空）の確認に着手したが、Apple ID側の認証が絡む対話操作のため、本セッション内では完了せず持ち越し。

- EAS（`stechmikami` アカウント）へのログインは確認済み。Apple資格情報はまだ未確認
- 次回、以下のどちらか（両方が望ましい）で確認する：
  1. `npx eas-cli credentials --platform ios`（対話式。build profileは `preview` を選択し、Apple Team・証明書・プロビジョニングプロファイルの設定有無を見る）
  2. https://developer.apple.com/account/ に直接ログインし、Membershipのステータス（Active / 未加入 / 期限切れ）を確認（こちらが一次情報）
