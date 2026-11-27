# 進捗・課題メモ

> 日々の進捗と未解決課題をここに置く。プロジェクト完了後は削除予定の一時ファイル。

## 甲側の対応待ち（2026-11-26 時点）

- **楽天ウェブサービスのアプリID発行**：商品価格の自動取得・表示機能に必要（詳細は11/17のセクション参照）。湯本様へ依頼文を送付済み。アプリIDを受け取り次第、`functions/.env.wellnessidtest` に設定してデプロイする。
- **`wellness-id-62d44` への一時的なオーナー権限付与**：Functionsデプロイがサービスアカウントの権限不足でブロック中（詳細は本番環境のセクション参照）。湯本様への依頼文を準備中・送付待ち。

## 検討事項（スコープ外・将来的な機能アイデア）

- **アフィリエイト収益化（2026-11-17 時点、未着手・要検討）**：現状、商品の外部リンク（Amazon／楽天）はアフィリエイト追跡なしのただのURL。収益化するなら、Amazon・楽天それぞれ「開発者登録」とは別に「アフィリエイト登録」が必要で、リンクURLをアフィリエイトID付きの形式に変える必要がある。費用はかからないが、ユーザーへの開示（景品表示法・ステマ規制まわりの配慮。TODO-Bの「PR」ラベルの考え方と足並みを揃えるべきか要検討）も合わせて検討する必要がある。今回は価格表示機能の完成を優先するため着手しない。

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

- ✅ **Firestore作成・Blazeプラン変更：完了済み**（2026-11-17確認。`firebase firestore:databases:list --project wellness-id-62d44` で `(default)` データベースが `FIRESTORE_NATIVE` / `STANDARD` で存在することを確認。Blaze適用はユーザー申告ベース、Firestore存在と合わせて矛盾なし）
- ✅ **Firestore rules / indexes デプロイ：完了**（2026-11-17、`firebase deploy --only firestore:rules,firestore:indexes --project wellness-id-62d44`）
- ✅ **Storage rules デプロイ：完了**（2026-11-17、`firebase deploy --only storage --project wellness-id-62d44`。`firebasestorage.googleapis.com` が自動で有効化された）
- 🚨 **Functions デプロイ：失敗（ブロック中）**（2026-11-17）：9関数すべてCloud Buildの段階で失敗。
  ```
  Build failed: Access to bucket gcf-sources-603965136087-asia-northeast1 denied.
  You must grant Storage Object Viewer permission to 603965136087-compute@developer.gserviceaccount.com.
  ```
  編集者権限ではIAM付与ができず自己解決不可（`wellnessidtest`と同根のGCPデフォルトSA権限不足の問題。詳細は2026-10-06のセクション参照）。`wellnessidtest`での経験から、Functionsをデプロイすると同系統の問題（v1トリガー用`appspot`SAの権限不足等）が本番でも再発する可能性が高いと想定。
  - 対応方針：湯本様経由で甲に `wellness-id-62d44` 限定の**一時的なオーナー権限**付与を依頼する文面を作成・送付準備中（編集者権限の往復で都度IAM指示を出すより確実なため）。付与され次第、IAM修正→Functionsデプロイ→必要に応じて編集者権限に戻す。
- **残り（編集者権限で対応可能）**：Authentication有効化・本番用の予算アラート設定 等。未着手。
- **オーナー権限待ち**：Functionsデプロイのブロック解消（上記）。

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

## 2026-11-17

### Apple Developer Program登録状況：名義確認・甲側の状況ヒアリング待ち

- `npx eas-cli credentials --platform ios` を試みたが、Claude Code経由のターミナルでは標準入力が割り当てられず対話プロンプトに答えられないため実行不可（`Input is required, but stdin is not readable`）。EASログイン状態自体は `whoami` で確認済み（`stechmikami` / `y.mikami@stechco.net`、Owner権限）。
- **決定**：Apple Developer Programアカウントは**甲（クライアント）名義**で登録・運用する（納品後のApp Store掲載・審査提出・更新を甲が行う想定のため）。乙（stechco）のApple IDではない。詳細は開発環境メモリ（`firebase-dev-project-wellnessidtest`）に記録済み。
- ユーザーの認識（未確認・推測）：「おそらく甲側がApple Developer Programへの加入手続きを行い、Appleの審査（組織向け加入時のD-U-N-S番号確認等）を提出しているところではないか」とのこと。確定情報ではないため、**次回、甲に直接ステータスを確認する**（未加入／審査中／Active済みのどれか、Active済みなら「App Store Connect上でこちらのApple IDをUser（Developer以上の役割）として招待してもらう」依頼が必要）。

### `wellnessidtest` のCallable Functions動作確認：✅ 完了

Apple Developer Program待ちとは独立して進められる作業として着手。

- **コード品質の再確認**：`npm run typecheck` / `npm run lint`（app・functions・scripts）はエラーゼロ。`firestore.rules` のテストは実は既に68件実装済みで全てpass（以前の調査は誤り）。`postReview.ts` もクライアントと同じ `reviewDraftSchema`（`app/src/types`）を直接importしており、zodスキーマ共有も問題なし（以前の調査は誤り）。
- **Maestro E2E**：`.maestro/` 配下にflow一式とtestID追加を新規実装（Opusエージェント）。ただしこのWindows環境にはMaestro CLI・Android SDK・iOSシミュレータが無く、**実行は一度もできていない**。コードの構文チェックのみ。要・別環境（macOS/Android）での実行確認。✅ コミット済み（`f61abb8`）。
- **動作確認の方法**：このPCはWindowsのためiOSシミュレータ不可。Expo Go（実機）はSDKバージョン互換性エラーで使えなかった。代わりに `expo start` のWeb版（`react-native-web`導入済みで標準対応）をLAN経由でブラウザから検証する方法を採用し、これが有効だった。
- **`wellnessidtest` への実データ投入**：既存の `scripts/seed/index.mts` は意図的な安全装置（`demo-`プレフィックスのプロジェクトID以外には書き込まない）があり使えなかったため、別スクリプト `scripts/seed/seed-wellnessidtest.mts` を新規作成（既存の生成ロジックを再利用、サービスアカウント認証、`project_id === "wellnessidtest"` の二重チェック付き）。`wellnessidtest`のサービスアカウントキーを `.secrets/wellnessidtest-serviceAccount.json` に配置（`.gitignore` の `*serviceAccount*.json` で除外済み）。969件書き込み、書き込み前後の検証OK（concerns 14件／items 100件）。ダミー投稿者の実Authアカウントは意図的に作らず（`authorSnapshot`で表示には足りるため、推測しやすいパスワードのテストアカウントを実環境に置かない判断）。複合インデックス（`concernIds` array-contains × `avgScore` 等）も `wellnessidtest` にデプロイ済みと確認済み。
- **真の原因だったIAM権限不足を発見・解消**：ブラウザ経由でサインアップ→口コミ投稿を試すと「サーバーに接続できませんでした」エラー（`functions/internal`）。Node経由でクライアントSDKから直接 `postReview` を呼んで切り分けたところ、ブラウザのCORSではなく**サーバー側の500エラー**と判明。`firebase functions:log` で `PERMISSION_DENIED: Missing or insufficient permissions`（Firestoreへの書き込み権限不足）を確認。`wellnessidtest` は2026-10-06作成のプロジェクトで、Googleの仕様変更（2021年9月以降の新規プロジェクトはデフォルトサービスアカウントにEditor権限が自動付与されない）の影響と判断。
  - **対応**：Google Cloud Console（IAM画面）で `822292324455-compute@developer.gserviceaccount.com`（Default compute service account）に `Cloud Datastore User`（`roles/datastore.user`）と `Firebase Authentication Admin`（`roles/firebaseauth.admin`、`deleteAccount`用の予防措置）を追加。ユーザーに手動で実施してもらった（gcloud CLI非導入、Firebase CLIの認証情報からのIAM変更は権限不足のため不可）。
  - **確認結果**：✅ `postReview`成功（新規サインアップ→口コミ投稿が通る）／✅ `toggleLike`成功（他人の口コミにいいねできる。自分の口コミには「自分の口コミには付けられません」と正しく拒否される＝ビジネスロジックも正常）。
- **`reportReview` / `deleteReview` / `deleteAccount` / `rebuildRankings` も動作確認・後片付け完了**（2026-11-17）。診断用Authユーザー・口コミ・通報は全て削除し、`items/prd-001`の集計値も診断前と完全一致する値に再計算済み。`rebuildRankings`は管理者クレーム無しで`permission-denied`になることも確認（認可ロジック正常）。
- **🚨 新たに発見したバグ：`onUserCreated`（v1トリガー、サインアップ時に`role: 'free'`のCustom Claimsを付与する関数）が毎回権限エラーで失敗している**。ログに `Credential ... has insufficient permission to access the requested resource`。v1関数は先ほどIAM修正した「Default compute service account」ではなく、**App Engineのデフォルトサービスアカウント（`wellnessidtest@appspot.gserviceaccount.com`）で動いている**ためと推測（そちらには`roles/firebaseauth.admin`等が付与されていない）。影響：**現在`wellnessidtest`にサインアップしている実ユーザーは誰もCustom Claimsの`role`が付いていない**（admin以外の既存Authユーザー全員で確認）。
  - **✅ 解消済み（2026-11-17）**：`wellnessidtest@appspot.gserviceaccount.com` に `Cloud Datastore User` と `Firebase Authentication Admin` を付与して解消。
    - 原因の切り分けに手間取った点のメモ：このサービスアカウントは実在しIAM権限ゼロの状態だったため、Google CloudのIAM画面の一覧に**表示されていなかった**（権限が1つも無いプリンシパルは一覧に出ない）。「一覧から編集」ではなく「アクセス権を付与（新規プリンシパル追加）」が必要だった。実際にどのサービスアカウントが使われているかは、Cloud Functionsの当該関数の詳細画面（「サービスアカウント」欄）で確認するのが確実（IAM一覧からの推測は外れることがある）。
    - 修正後、新規サインアップで `role: 'free'` のCustom Claimsが即時に付与されることを確認済み。
  - **✅ 残課題・解消済み（2026-11-27）**：このバグの影響期間中（`wellnessidtest`作成〜2026-11-17修正まで）にサインアップした既存ユーザー2件（`test@gmai.com` / `test@test.com`）にCustom Claimsが付与されないまま残っていた問題。バックフィルスクリプト `scripts/backfill-role-claims-wellnessidtest.mts`（`npm run backfill:wellnessidtest-claims` でドライラン、`:apply` で実行）を新規作成し、2件とも `role: 'free'` を付与。再度ドライラン確認し、対象0件（全3件に`role`あり）を確認済み。
- **Maestro E2Eの実環境での実行確認（macOS/Android環境が必要）**：未着手のまま

## 2026-11-20

### Apple Developer Program：甲の加入審査通過を確認

- ✅ **甲（クライアント）名義のApple Developer Program加入審査が通過**したとの報告をユーザーから受けた（2026-11-20）。2026-11-17のセクションで「未加入／審査中／Active済みのどれか」としていた不確定状態が確定し、**Active済み**であることが判明。
- **次のアクション**：
  1. **甲へのUser招待依頼**（未着手）：App Store Connect上で、こちらのApple ID（`y.mikami@stechco.net`）をUser（Developer以上の役割）として招待してもらうよう甲に依頼する。
  2. **資格情報の設定**：招待を受けたら `npx eas-cli credentials --platform ios` で資格情報（Apple Team・証明書・プロビジョニングプロファイル）を設定する。⚠️ この対話式コマンドはClaude Code経由のターミナルでは実行できない（stdin不可、2026-11-17時点で既知）ため、**ユーザー自身の端末で実行する必要がある**。
  3. **TestFlight配信の試行**：資格情報の設定後、`eas build --profile preview` → `eas submit` でTestFlight配信を試す。

### 他のブロッカー：状況変化なし

- 🚨 **本番Firebase（`wellness-id-62d44`）のFunctionsデプロイ**：一時的なオーナー権限付与の依頼は11/17時点から状況変化なし。継続して甲の対応待ち。
- **楽天ウェブサービスのアプリID受領**：11/17時点から状況変化なし。継続して甲の対応待ち。

## 2026-11-26

### Apple Developer Program：甲によるApp Store ConnectへのUser招待を受領

- ✅ **甲からApp Store ConnectのUser招待を受領**（ユーザー報告）。2026-11-20時点の「次のアクション1（甲へのUser招待依頼）」が完了し、ブロッカーが解消。
- **次のアクション**：
  1. 招待の承諾（Apple IDでApp Store Connectにログインし、招待を承認する。ユーザー自身の操作）。
  2. **資格情報の設定**：`npx eas-cli credentials --platform ios` で資格情報（Apple Team・証明書・プロビジョニングプロファイル）を設定する。⚠️ この対話式コマンドはClaude Code経由のターミナルでは実行できない（stdin不可、2026-11-17時点で既知）ため、**ユーザー自身の端末で実行する必要がある**。
  3. **TestFlight配信の試行**：資格情報の設定後、`eas build --profile preview` → `eas submit` でTestFlight配信を試す。

### `eas-cli credentials` 実行時エラー：「Apple AccountがiTunes Connect用に設定されていない」

- ユーザーが `eas-cli credentials --platform ios` を実行したところ、Apple IDがiTunes Connect（App Store Connect）用に設定されていない旨のエラーが発生。
- **原因の切り分け**：EAS公式ドキュメント（[Apple Developer Program roles and permissions for EAS Build](https://docs.expo.dev/app-signing/apple-developer-program-roles-and-permissions)）によると、証明書・プロビジョニングプロファイルの生成が可能なのは、組織アカウントで `Account Holder` / `Admin` ロール、または `App Manager` ロール＋App Store Connectユーザー権限の「証明書、識別子、プロファイルへのアクセス」ON の場合のみ。招待されたロールがこれを満たしていない可能性が高い。
- **対処方針（甲に依頼）**：App Store Connect「ユーザとアクセス」で `y.mikami@stechco.net` のロールを `Admin` に変更、または `App Manager` ロールのまま証明書アクセス権限をONにしてもらう。
- **代替案**：甲（Account Holder）自身の端末で一度 `eas-cli credentials --platform ios` を実行し証明書をEASプロジェクトに登録してもらえば、以降はこちら側のロールが低くてもビルドは可能。
- ✅ **甲へロール変更の依頼文を送付済み**（2026-11-26）。`Admin`への変更、または`App Manager`＋証明書アクセス権限ONのいずれかを依頼。
- 次回、甲からの対応完了の連絡を受けたら `npx eas-cli credentials --platform ios` を再実行して解消するか確認する（ユーザー自身の端末で実行）。
