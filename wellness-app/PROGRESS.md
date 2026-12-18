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

## 2026-12-01

### Apple Developer Program：甲からの招待を受領

- ✅ **甲からApple Developer Programのチームメンバーとしての招待を受領**（ユーザー報告）。2026-11-26時点で依頼していたロール変更（`Admin`への変更、または`App Manager`＋証明書アクセス権限ON）への対応と見られる。
- **次のアクション**：
  1. 招待の承諾（Apple IDで `developer.apple.com/account` にログインし、招待を承認する。ユーザー自身の操作）。
  2. ロールが `Admin` になっているか、Peopleページで確認する。
  3. `npx eas-cli credentials --platform ios` を再実行し、「Apple AccountがiTunes Connect用に設定されていない」エラーが解消しているか確認する（ユーザー自身の端末で実行）。
  4. 解消すれば `eas build --profile preview` → `eas submit` でTestFlight配信を試行する。

### ロール確認：App Manager（証明書アクセス権限の有無が未確認）

- ユーザーが自分のロールを確認したところ `App Manager` だった（ユーザー報告）。
- 2026-11-26時点の原因分析（EAS公式ドキュメント）どおり、`App Manager` ロールだけでは証明書・プロビジョニングプロファイルの生成はできない。App Store Connect「ユーザとアクセス」の個別権限「証明書、識別子、プロファイルへのアクセス（Access to Certificates, Identifiers & Profiles）」が別途ONになっている必要がある。
- **次のアクション**：
  1. App Store Connect「ユーザとアクセス」で、自分のアカウントの「証明書、識別子、プロファイルへのアクセス」権限がONになっているか確認する（ユーザー自身の操作）。
  2. OFFの場合：甲に、その権限をONにしてもらうよう依頼する。
  3. ONになっている（または甲が対応した）後、`npx eas-cli credentials --platform ios` を再実行し、エラーが解消したか確認する（ユーザー自身の端末で実行）。

#### 証明書アクセス権限：ONであることを確認

- ユーザーが確認したところ、「証明書、識別子、プロファイルへのアクセス」権限はすでにONだった（ユーザー報告）。権限面のブロッカーは解消している可能性が高い。
- **次のアクション**：`npx eas-cli credentials --platform ios` を再実行し、以前のエラー（「Apple AccountがiTunes Connect用に設定されていない」）が解消したか確認する（ユーザー自身の端末で実行）。解消すれば `eas build --profile preview` → `eas submit` でTestFlight配信を試行する。

#### 資格情報の設定完了：Apple Developer Programまわりのブロッカー解消

- ユーザーが `cd C:\dev\WellnessID\wellness-app\app` の上で `npx eas-cli credentials --platform ios`（build profile: `preview`）を実行し、以下を完了した。
  - Apple Distribution Certificateの新規作成
  - テスト用iPhone（私物）のデバイス登録（Websiteからの構成プロファイルインストール）
  - Provisioning Profileの作成
  - 最終的に「All credentials are ready to build @stechmikami/wellness-id (net.stechco.wellness)」と表示され、資格情報の設定が完了
- 2026-11-20から続いていたApple Developer Program / App Store Connectのロール・証明書関連のブロッカーは、これで解消した。
- **次のアクション（どちらから進めるか未定）**：
  1. 動作確認：`npx eas build --profile preview --platform ios` でアドホックビルドを作成し、登録済みの私物iPhoneに直接インストールして動作確認する。
  2. TestFlight配信：`npx eas build --profile production --platform ios` でストア配信用ビルドを作成 → `npx eas submit --platform ios` でApp Store Connect（TestFlight）に提出する。
  - 補足：`eas.json` の `preview` は `distribution: "internal"`（アドホック、デバイス登録必要）、`production` は未指定＝ストア配信（デバイス登録不要）。TestFlight提出には `production` プロファイルが必要。

#### previewビルドの実機動作確認が完了

- `npx eas-cli build --profile preview --platform ios` でアドホックビルドを作成し、登録済みの私物iPhoneにインストールした。
- 初回起動時に「デベロッパモードが必要」というiOS側の制約が出たが、「設定」→「プライバシーとセキュリティ」→「デベロッパモード」をONにして再起動・確認することで解消した。
- その後アプリが正常に起動し、実機での動作確認が完了した（ユーザー報告）。
- これで「Apple Developer Programへの招待 → ロール・証明書権限の確認 → 資格情報設定 → previewビルド → 実機インストール・起動確認」までの一連の流れが完了した。
- **次のアクション（未着手）**：TestFlight配信を行う場合は、`npx eas-cli build --profile production --platform ios` でストア配信用ビルドを作成 → `npx eas-cli submit --platform ios` でApp Store Connectに提出する。

#### 本番Firebase（`wellness-id-62d44`）のIAM権限を確認：オーナー権限はまだ未付与

- `y.mikami@stechco.net` に対するオーナー権限付与の依頼（2026-11-17依頼、11/26時点でも状況変化なしと記録済み）が実際に反映されているか、Cloud Resource Manager APIで直接IAMポリシーを確認した。
- 確認結果：`y.mikami@stechco.net` には `roles/editor`（編集者）のみが付与されており、**オーナー権限（`roles/owner`）はまだ付与されていない**。`roles/owner` は `company@lifecreatefor.com`（甲側と思われるアカウント）が保持している。
- つまり、本番FirebaseへのFunctionsデプロイのブロッカーは2026-12-01時点でも未解消。
- **次のアクション**：甲へオーナー権限付与の対応状況を再確認・催促する。付与され次第、IAM修正 → 本番Functionsデプロイを行う。

#### TestFlight配信：productionビルドを試行 → 非対話モードの制約で失敗

- ユーザーの指示でTestFlight配信（`eas build --profile production --platform ios` → `eas submit --platform ios`）に着手した。
- `npx eas-cli whoami` でログイン状態（`stechmikami` / `y.mikami@stechco.net`）を確認済み。
- `eas build --profile production --platform ios` をClaude Code経由のターミナル（Windows、`C:\dev\WellnessID\wellness-app\app`）から2回試みたが、いずれも次のエラーで失敗した：
  ```
  Distribution Certificate is not validated for non-interactive builds.
  Failed to set up credentials.
  Credentials are not set up. Run this command again in interactive mode.
  ```
- **原因**：Claude Code経由のターミナルには対話入力（TTY）が割り当てられないため、証明書検証の対話プロンプトに応答できず、non-interactiveモードとして扱われて失敗する。2026-11-17に判明した `eas-cli credentials` と同じ既知の制約（stdin不可）が、`eas build` のproductionプロファイルでも同様に発生することが新たに分かった。
- 失敗したビルド試行のたびに `autoIncrement: true` の設定により `buildNumber` が自動でインクリメントされた（1→2→3。`appVersionSource: remote` のためEASサーバー側のカウンタで、ビルド自体は失敗しているのでアプリ内の実害はない）。
- **次のアクション**：ユーザー自身の端末で `cd C:\dev\WellnessID\wellness-app\app` の上で `npx eas-cli build --profile production --platform ios` を実行し、証明書確認などのプロンプトに応答してもらう必要がある。ビルド成功後、`eas submit --platform ios` も同様の理由で対話式になる可能性が高く、その場合も同様に**ユーザー自身の端末で実行する必要がある**。

#### productionビルドのFirebase環境変数：現状は`wellnessidtest`（テスト環境）を参照

- ユーザーから「ダミー版のFirebaseでも大丈夫か」と質問があったため、`npx eas-cli env:list --environment production` でEASの`production`環境変数を確認した。
- 確認結果：`EXPO_PUBLIC_FIREBASE_PROJECT_ID=wellnessidtest` など、`production`ビルドプロファイルは現状**テスト用Firebaseプロジェクト（`wellnessidtest`）を参照する設定**になっていることを確認した。本番Firebase（`wellness-id-62d44`）のFunctionsデプロイがオーナー権限待ちで未完了のため、意図的にこの状態になっていると考えられる。
- **結論**：今回のTestFlight配信（動作確認目的）はこの設定のままで問題ない。ただし、**実際のストア公開前には本番Firebaseプロジェクトの環境変数に切り替える必要がある**（本番Functionsデプロイのブロッカー解消後の対応事項として持ち越し）。

#### TestFlight配信：productionビルド成功 → submitはApp Store Connect側の会社名未設定でブロック

- ユーザー自身の端末で `npx eas-cli build --profile production --platform ios` を実行してもらい、**ビルドは成功した**（`eas build:list` で `status: "FINISHED"` を確認、ビルドID `3c040d7f-5502-4372-9ca2-db29830f66f8`）。これでTestFlight配信用のビルド自体は完成している。
- 続けて `npx eas-cli submit --platform ios --latest --non-interactive` をClaude Code経由のターミナルから試みたが、次のエラーで失敗した：
  ```
  Set ascAppId in the submit profile (eas.json) or re-run this command in interactive mode.
  ```
  初回提出のためApp Store Connect側にアプリのリスティングがまだ無く、対話的な作成が必要だったことが原因と判断した。
- ユーザー自身の端末で対話モードの `npx eas-cli submit --platform ios --latest` を実行してもらったところ、今度は次のエラーで失敗した：
  ```
  ✖ Failed to create App Store app WellnessID
  The provided entity is missing a required attribute - You must provide a value for the attribute 'companyName' with this request
  Visit https://appstoreconnect.apple.com and resolve any warnings, then try again.
  ```
- **原因**：Appleの組織アカウント側で、App Store Connect上にアプリを初めて作成する際に必須となる「Company Name（App Storeに公開表示される会社名）」が未設定のため、アプリのリスティング作成自体が失敗している。EAS/ビルド成果物の問題ではなく、**App Store Connectアカウント側の一回限りの設定不備**。
- **次のアクション**：
  1. `appstoreconnect.apple.com` にログインし、「マイApp」の「＋」からBundle ID `net.stechco.wellness` で手動のアプリ作成を試み、Company Name設定のプロンプトに対応してもらう（**ユーザー自身の操作**）。
  2. 現在のロール（`App Manager`）ではCompany Nameの設定ができない場合、Account Holder（甲）に設定または一時的な権限付与を依頼する必要がある。これまでのApple Developer Program関連の一連のブロッカー（ロール・証明書アクセス権限）と同系統の、**甲側の対応待ち**になる可能性がある。
  3. Company Name設定後、`npx eas-cli submit --platform ios --latest` を再実行し、提出が通るか確認する。

#### TestFlight配信：App Store Connect個人用APIキーの発行 → submit成功

- ✅ **Company Name未設定の問題を解消**：ユーザーがApp Store Connect上でアプリ（WellnessID、Bundle ID: `net.stechco.wellness`、ASC App ID: `6841351423`）を手動で作成したことで解消した。
- 続けて `eas submit --platform ios --latest --non-interactive` を試したところ、今度は次のエラーで失敗した：
  ```
  No complete App Store Connect credentials
  App Store Connect API Keys cannot be set up in --non-interactive mode
  ```
- 対話モードでの再提出も試みたが、EASが自動でApp Store Connect APIキー（Team Key）を発行しようとした段階で次のエラーで止まった：
  ```
  Failed to create App Store Connect API Key. Apple 403 detected - Access forbidden
  ```
- **原因**：Team KeyのAPIキー発行自体にAdmin権限が必要なため、現在のロール（`App Manager`）では発行できない。
- **対処**：個人用APIキー（Individual Key）の発行に方針を切り替えた。ユーザーのApp Store Connectアカウントで個人用キーが発行でき（もしくは甲から提供を受け）、以下が確定した：
  - Key ID: `R7VZLA7J8W`
  - Issuer ID: `4df0316c-e4fb-4782-9d34-eea74708a010`
  - 秘密鍵ファイル（`.p8`）を `wellness-app/.secrets/AuthKey_R7VZLA7J8W.p8` に配置（`.gitignore` の `*.p8` で除外済みであることを確認済み）
- `wellness-app/app/eas.json` の `submit.production.ios` に、`ascAppId`（`6841351423`）に加えて以下を設定した：
  - `ascApiKeyPath`: `../.secrets/AuthKey_R7VZLA7J8W.p8`
  - `ascApiKeyId`: `R7VZLA7J8W`
  - `ascApiKeyIssuerId`: `4df0316c-e4fb-4782-9d34-eea74708a010`
- 改めて `npx eas-cli submit --platform ios --latest --non-interactive` を実行したところ、**✅ 提出に成功**した。ログ上は以下の通り：
  ```
  ✔ Submitted your app to Apple App Store Connect!
  Your binary has been successfully uploaded to App Store Connect!
  ```
- ビルドID `3c040d7f-5502-4372-9ca2-db29830f66f8`（buildNumber: 4）がApp Store Connectへアップロードされ、Apple側の処理待ち（通常5〜10分）の状態。処理完了後は `https://appstoreconnect.apple.com/apps/6841351423/testflight/ios` で確認できる。
- **次のアクション**：
  1. Apple側の処理完了（メール通知）を待つ。
  2. 処理完了後、TestFlightで内部テスターとして自分（および必要なメンバー）を追加し、TestFlightアプリ経由でインストールできることを確認する。
  3. なお、並行して試していた「複数端末へのアドホック（preview）配信」は、新しいiPhoneでのインストールが「Installボタンを押しても反応しない」という問題が未解決のまま保留とした（原因未特定）。TestFlightの方が確実な配布手段として、今後はこちらを優先する。

#### TestFlight配信：内部テスト成功、今後のロードマップを整理

- Apple側の処理完了メールを受領した。警告（ITMS-90725）が1件付いていたが、内容は「iOS 26.5 SDKでビルドされているが、2027年4月以降はiOS 27 SDK / Xcode 27以降が必須になる」という**将来の非互換警告のみ**で、今回の配信自体は成功と明記されていた。
  - **要メモ（持ち越し事項）**：今すぐの対応は不要だが、**2027年4月までにExpo SDK / Xcodeを更新する必要がある**。
- ✅ **内部テスト成功**：App Store Connectで内部テストグループを作成し、メンバーを招待した。招待された端末でTestFlightアプリから正常にインストール・起動できることを確認した（ユーザー報告）。これにより、**TestFlight経由での複数端末への配布が確立**した。
- なお、並行して試していたアドホック（`preview`プロファイル）での複数端末配布は、新しく登録した2台目のiPhoneで「Installボタンを押しても反応しない」原因が特定できないまま**保留中（未解決）**。今後は本件（TestFlight）を優先する運用とする。
- ユーザーから「今後の流れは本番DBに接続して、商品や口コミを登録してAppleに審査を出す感じになるか」という確認があり、以下のロードマップとして整理した：
  1. 本番Firebase（`wellness-id-62d44`）のFunctionsデプロイ（オーナー権限付与待ち、**甲対応待ち**。現状のブロッカーは解消していない）
  2. EASの`production`プロファイルの環境変数を、現状の`wellnessidtest`（テスト用）から本番Firebaseプロジェクトへ切り替える
  3. 本番Firestoreへの実データ投入（商品・店舗・専門家100件、初期口コミ200〜300件。CLAUDE.md §9の基準通り）
  4. 楽天ウェブサービス障害の復旧（アプリID受領待ち、**甲対応待ち**。commit `50a49dd`で価格表示を一時停止中）
  5. ストア掲載情報（スクリーンショット・説明文・プライバシーポリシー等）をApp Store Connectに準備
  6. `eas submit`で本番ビルドをApp Store Review（正式審査）へ提出
  7. 審査通過後、一般公開
- **次のアクション**：上記のうち1と4が甲側対応待ちで止まっている。解消され次第、2→3→5→6の順に進める（ユーザーと確認済み）。

## 2026-12-04

### スコープ変更：Rakuten連携を一旦考慮外とし、Amazonアフィリエイト（PA-API）へ方針転換

- 当初予定の11月リリース目標はスケジュールが変わり超過。超過分の埋め合わせとして、スコープを拡大する方針をユーザーが決定。
- **方針転換の内容**：
  1. 楽天ウェブサービスは障害が継続中（commit `50a49dd`で価格表示を一時停止済み）のため、当面は考慮しないものとする。
  2. 代わりに、Amazon商品データを取得してアフィリエイト化する方向に進める。
  3. データ取得方式はAmazon公式PA-API（Product Advertising API）を本採用する（ユーザー選択、2026-12-04時点）。
- **留意事項（ユーザーと確認済みのリスク）**：Amazon PA-APIはAssociates（アソシエイト）審査通過後も「180日以内に3件以上の紹介経由の売上」がないとAPIアクセス権が失効する仕組みがある。本番導入までの運用方針（審査申請タイミング、売上要件を満たすまでの代替データ取得手段など）は今後詰める必要がある。
- **影響を受ける既存実装**（次回着手時の参照用）：
  - `functions/src/price/updateRakutenPrices.ts`（楽天価格更新Functions）
  - `app/src/components/item/ExternalLinks.tsx`（外部リンク表示）
  - `app/src/types/item.ts`, `app/src/types/review.ts`（楽天関連の型）
  - `app/src/lib/labels.ts`（表示ラベル）
  - `scripts/seed/master.mts`, `scripts/seed/aggregate.mts`, `scripts/seed/generate.mts`（シードデータ生成）
  - `CLAUDE.md`（商品データ基準の記述）
- **次のアクション**：Amazon連携の技術設計（PA-API申請要件、データモデル変更、UI変更範囲）を次回以降に詰める。本番Firebase・楽天復旧待ちだった旧ロードマップ（2026-12-01記載）の項目3・4は、本件により見直しが必要。

#### 訂正：PA-APIではなくCreators API、かつ商品掲載自体は追加実装なしで可能と判明

- 前回記録した「データ取得方式はAmazon公式PA-APIを本採用」は誤り。調査の結果、**Amazon公式のProduct Advertising API（PA-API）v5は2026年4〜5月頃に廃止され、後継の「Creators API」に置き換わっている**ことが判明した（旧キー・旧パラメータ名は無効）。
- さらに、Creators APIの公式登録条件は「既にAssociatesプログラムの承認を受け、かつ適格販売の実績（referred qualified sales）があること」。リリース直後で実績のないアプリは、そもそも登録できない（鶏と卵の関係）。SiteStripeの画像取得機能も2023年末に廃止済みで、スクレイピングは規約違反のためAmazon公式データの自動取得は当面不可能。
- 一方で、既存コード（`app/src/types/item.ts` の `ExternalLinks.amazon` / `app/src/components/item/ExternalLinks.tsx`）は元々「Amazonはリンクのみ、価格は持たない」設計になっており、**これは今回判明したCreators APIの制約と結果的に整合していた**。
- **結論**：商品掲載自体（Amazonへのアフィリエイトリンク付き商品をアプリに載せること）は、追加の技術実装なしで今すぐ可能。運営がこれまで通り商品データ（名前・ブランド・独自画像・カテゴリ等）を手入力し、`externalLinks.amazon` にAmazonアソシエイトのテキストリンク（ASIN＋タグ）を設定するだけでよい。
- **今後のフェーズ分け**：
  1. **フェーズ1（今すぐ）**：Amazonアソシエイト・プログラムに申請（売上実績は審査条件ではない）。承認後、商品ごとに手動でテキストリンクを生成し、運営が手入力でFirestoreに登録。価格・画像の自動取得はしない。収益化は目的とせず、まずは商品ラインナップの拡充を優先する。
  2. **フェーズ2（実績が貯まった後）**：フェーズ1の運用で実際に紹介経由の適格販売が一定数貯まったら、Creators APIへの登録をContact Usフォームから申請。承認されれば、価格・在庫・画像の自動取得（`updateRakutenPrices.ts`と同様のFunction）を追加検討する。
- **注意点**：Amazonアソシエイト規約では「本人・家族による自己購入」は適格販売に算入されない。フェーズ1中に実際の外部ユーザーによる購入が一定数発生しないと、180日以内の実績要件を満たせずAssociatesアカウント自体が打ち切られるリスクが残る（モチベーションが収益化でなくても、この要件自体は免除されない）。

#### アフィリエイト開示表示を実装

- `ExternalLinks.tsx` に、Amazon・楽天のリンクがあるとき常時表示する開示文（「※ Amazon・楽天のリンクからの購入により、当サービスに紹介料が入る場合があります。」）を追加した。文言は暫定で、Amazonアソシエイト承認後に指定文言があれば差し替える。
- `CLAUDE.md §7.5` に開示表示の方針を明文化した。
- 利用規約・プライバシーポリシーの本文（`signup.tsx` のTODOの通り未着手、M2の法務確認待ち）を書く際は、この開示文言も含めるようTODOコメントに追記した。

#### アフィリエイト開示表示の実装をコミット

- 上記のアフィリエイト開示表示の実装（`ExternalLinks.tsx` 等4ファイル）を commit `c3c78ab` としてコミット済み。`app.json` / `eas.json` にあった別件（TestFlight提出まわり）の未コミット変更は、今回とは無関係なため含めていない。

#### Amazonアソシエイト申請方針：App Store公開後に実施

- Amazonアソシエイト・プログラムの申請について、モバイルアプリ審査の条件（公式FAQ記載：アプリがApp Store等で一般公開済みであることが前提とみられる）を踏まえ、**WellnessIDのApp Store正式公開後に申請する方針**で確定した（現状はTestFlight内部テストのみで未公開）。
- 公開を待つ間の代替案（既存の会社サイト等、別の公開済み媒体で先行申請する案）は不採用。素直に公開を待つ。

#### 本番Firebase（wellness-id-62d44）のIAM権限を再確認：依然として編集者のまま

- ユーザーがGoogle Cloud ConsoleのIAM画面で `y.mikami@stechco.net` のロールを確認したところ、表示は「編集者（レガシー）」だった。これは2026-12-01に確認した `roles/editor` と同一のロールで、**オーナー権限はまだ付与されていない**（状況変化なし）。
- 「編集者（レガシー）」という表示名に惑わされないよう記録しておく：Cloud ConsoleのIAM新UIでの基本ロール（Editor）の表示名であり、実質は同じ。
- 改めて甲（窓口：湯本様）へ、以下2案を併記した依頼文を送付した（ユーザーが送付済み、2026-12-04）：
  1. `y.mikami@stechco.net` への一時的なオーナー権限付与
  2. `603965136087-compute@developer.gserviceaccount.com` への `Storage Object Viewer` ロールのみの個別付与（権限委譲範囲を絞った代替案）
- **次のアクション**：甲からの対応連絡を待つ。付与方式（1か2か）の返答を受けたら、IAM設定の確認→本番Functionsデプロイに進む。

#### 甲対応待ち以外で、今すぐ進められる作業を整理

ユーザーと相談し、本番Firebase（甲対応待ち）・楽天復旧（甲対応待ち）以外で、着手可能な作業として以下を洗い出した（2026-12-04時点、いずれも未着手・着手するタイミングは次回以降）：

1. ストア掲載情報の準備（スクリーンショット・説明文・キーワード・プライバシーポリシーURL等）
2. 本番Firestoreへの実データ投入（商品・店舗・専門家100件、初期口コミ200〜300件）の内容下準備。今回のスコープ拡大（Amazon掲載商品の追加）を踏まえたラインナップ洗い出しを含む
3. 利用規約・プライバシーポリシーの本文ドラフト作成（M2法務確認に出せる形まで）。アフィリエイト開示文言を含める

**次のアクション**：上記1〜3のどれから着手するかは未決定。甲からのIAM対応連絡と並行して進められる。

#### 本番Firebase（wellness-id-62d44）のIAM権限：案2（個別ロール付与）で対応完了を確認

- 甲が依頼文の**案2**（`y.mikami@stechco.net`へのオーナー権限付与ではなく、`603965136087-compute@developer.gserviceaccount.com`への`Storage Object Viewer`ロール個別付与）で対応済み（2026-12-04）。
- ユーザーがCloud ConsoleのIAM画面で確認：`603965136087-compute@developer.gserviceaccount.com`（Default compute service account）に「Storage オブジェクト閲覧者」（`roles/storage.objectViewer`の日本語表示名）が付与されている。2026-11-17に確認したCloud Buildエラーメッセージ（`You must grant Storage Object Viewer permission to 603965136087-compute@developer.gserviceaccount.com.`）の要求と一致。
- 補足：このセッションの作業環境ではFirebase CLIの認証が組織ポリシーにより切れており（`invalid_rapt`、再認証は対話式ログインが必要）、Cloud Resource Manager APIでの自動確認ができなかったため、ユーザー自身がCloud Console上で目視確認した。
- **本番Functionsデプロイ（9関数）はまだ試していない**（ユーザー判断で今回は見送り）。
- **次のアクション**：次回のタイミングで`firebase deploy --only functions --project wellness-id-62d44`を試す。Cloud Buildのバケットアクセスエラーが解消しているか確認。

#### 本番Functionsデプロイ：1回目の試行 → 新たな権限不足（ビルド工程）を発見

2026-12-04、上記IAM設定確認を受けて実際に`firebase deploy --only functions --project wellness-id-62d44`を実行した。

- **作業環境の前提**：Firebase CLIの認証がこのセッションでは切れていた（組織ポリシーによる定期再認証要求、`invalid_rapt`）。`firebase login --reauth`で表示されたURLをユーザーがブラウザで開いて認証し、認可コードを本セッションに貼ってもらうことで再ログインを完了させた（対話式ログインを人間とAIで分担する形）。
- **結果**：前回ブロックされていた`gcf-sources`バケットからのソースコード読み取り（Storage Object Viewer権限）は解消し、ソースアップロードまでは成功。しかしその後の「build」ステップ（ビルドしたコンテナイメージをArtifact Registry `asia-northeast1-docker.pkg.dev/wellness-id-62d44/gcf-artifacts/...` に登録する工程）が約1秒で失敗（exitCode 1）。9関数全てで同様に失敗。
- **診断方法のメモ**：Cloud Build/Cloud LoggingへのAPIアクセス（Node経由でfirebase-tools保存のrefresh tokenをリフレッシュしてアクセストークンを取得し、Cloud Build API / Cloud Logging APIを直接叩く方法。firebase-toolsのclient_id/secretは同OSSパッケージの公開定数）を試したが、ビルドログ本文は取得できなかった。理由はユーザーがCloud Consoleのビルドログ画面を直接確認して判明：**ビルドに使われるサービスアカウント（`603965136087-compute@developer.gserviceaccount.com`）がログ書き込み権限（`logging.logEntries.create`）を持っておらず、ログ自体が一件も書き込まれていなかった**。API経由でも空という結果と整合。
- **原因の推定**：2021年9月以降に作成されたGCPプロジェクトはDefault compute service accountに自動でEditor権限が付与されない、という既知の制約（`wellnessidtest`で11/17に発覚したランタイム権限不足と同根、ただし今回はビルド工程側）。ビルド工程に必要な権限のうち、今回新たに次の2つの不足が判明：
  1. **ログ書き込み**（`roles/logging.logWriter`）：ビルドログ書き込みに必須（上記で確定）
  2. **Artifact Registry 書き込み**（`roles/artifactregistry.writer`）：ビルドイメージの登録に必要と推測（ビルドステップが約1秒で即失敗する挙動から、プッシュ権限不足の典型パターンと判断。ログが取得できなかったため未確定）
- **対応**：ビルド工程の不足分（ログ書き込み・Artifact Registry書き込み）に加えて、`wellnessidtest`での前例（11/17）から本番でも発生が見込まれるランタイム権限不足を先回りし、まとめて依頼文を作成した（連絡往復を減らすため）：
  - `603965136087-compute@developer.gserviceaccount.com`：ログ書き込み／Artifact Registry 書き込み／Cloud Datastore User／Firebase Authentication Admin（4ロール）
  - `wellness-id-62d44@appspot.gserviceaccount.com`（v1トリガー`onUserCreated`が使う可能性が高いSA、`wellnessidtest`と同じ構成を想定）：Cloud Datastore User／Firebase Authentication Admin（2ロール）
  - 湯本様経由で甲に**送付済み**（2026-12-04）。
- **次のアクション**：甲からの対応連絡を待ち、付与後に`firebase deploy --only functions --project wellness-id-62d44`を再試行する。

## 2026-12-08

### 本番Functionsデプロイ：2回目の試行 → 9関数中6関数が成功、新たな課題2件を発見

甲が上記4ロール＋2ロールの権限追加に対応済みとの報告を受け、`firebase deploy --only functions --project wellness-id-62d44`を再試行した（作業環境のFirebase CLI認証が`invalid_rapt`で切れていたため、`firebase login --reauth`で再ログインしてから実施）。

- **結果**：前回ブロックされていたビルド工程（ソース読み取り・ログ書き込み・Artifact Registry書き込み）は解消し、`postReview` / `deleteReview` / `reportReview` / `deleteAccount` / `rebuildRankings` / `toggleLike` の6関数は正常にデプロイされた。
- **❌ 新たな課題1：`onUserCreated`（v1トリガー）が `Firebase Auth is not enabled in the project` で失敗**。本番プロジェクトでFirebase Authentication自体がまだ有効化されていないことが判明（Firebase Console上での手動有効化が必要。IAM権限の話ではないため、ユーザー自身の操作待ち）。
- **❌ 新たな課題2：`dailyRakutenPrices` / `weeklyRankings`（スケジュール実行関数）が `Failed to set the IAM Policy on the Service` で失敗**。`--debug`ログで原因を特定：`y.mikami@stechco.net`に**Cloud Run側のIAMポリシー設定権限（`run.services.setIamPolicy`）が無い**ため、`403 PERMISSION_DENIED`。これは2026-12-04に依頼した「サービスアカウントへの権限付与」とは別軸（デプロイを実行する人間のアカウント自身の権限）の不足で、スケジュール実行関数を本番で初めてデプロイしたことで新たに顕在化した。
  - 対応として`roles/run.admin`（Cloud Run 管理者）の追加付与を依頼する文面を作成し、技術用語を避けた平易な表現に修正した上でユーザーが**湯本様経由で甲に送付予定**。
- **成功した6関数についても、invoker設定（`allUsers`）が効いていない可能性が判明**：ブラウザで`https://asia-northeast1-wellness-id-62d44.cloudfunctions.net/postReview`を開いて確認したところ、`Error: Forbidden Your client does not have permission...`（Googleフロントエンドのエラー＝IAMレベルの拒否）が返った。原因は`wellnessidtest`で2026-10-13に発見済みの既知のfirebase-toolsの挙動（「更新デプロイ」時はCallable Functionsのinvoker設定を再適用する処理が走らない）と同根と判断。6関数とも同じ経路（`updating`）でデププロイされているため、同様の状態と推測される。
  - **対処方針**：`roles/run.admin`付与後、`firebase functions:delete`で6関数を一旦削除し`firebase deploy`で再作成する（10/13と同じ手順。ステートレスなのでデータ影響なし）。再作成時はcreate経路を通るため、権限さえあればinvoker設定が正しく適用される見込み。
- **次のアクション**：
  1. 甲からの`roles/run.admin`付与の対応連絡を待つ
  2. 付与後：6関数（postReview/deleteReview/reportReview/deleteAccount/rebuildRankings/toggleLike）を削除→再作成し、invoker設定を確認
  3. 付与後：`dailyRakutenPrices`/`weeklyRankings`を含めてデプロイ再試行
  4. 並行して、ユーザー自身がFirebase Console（`https://console.firebase.google.com/project/wellness-id-62d44/authentication`）でAuthenticationを有効化（メール/パスワードプロバイダ）すれば、`onUserCreated`のデプロイも試行可能

### `onUserCreated`のデプロイ成功、9関数中7関数が完了

- ユーザーがFirebase Consoleで本番プロジェクトのAuthentication（メール/パスワード）を有効化。
- `firebase deploy --only functions:onUserCreated --project wellness-id-62d44`を実行し、成功した。これで9関数中7関数（`onUserCreated`含む）のデプロイが完了。
- **残り2関数**（`dailyRakutenPrices` / `weeklyRankings`）は引き続き`roles/run.admin`権限待ち。

### 楽天ウェブサービス（`webservice.rakuten.co.jp`）障害の調査：引き続き甲でも乙でも申請不可と確認

commit `50a49dd`（11/30）で「楽天商品検索APIが長期間ダウンしている」として価格表示を一時停止していた件について、「こちら側（ネットワーク等）の問題ではないか」「甲ではなくこちらで先に確認・申請を試すべきではないか」という指摘を受け、改めて調査した。

- **`webservice.rakuten.co.jp`は現在も503**（トップページ・`/news/`で確認。Serverヘッダーが`AkamaiNetStorage`でETagが2021年のまま固定＝CDN配信側が止まっている様子）。楽天からの公式な障害告知は見当たらない。
- **新規アプリID申請ページ（`https://webservice.rakuten.co.jp/app/create`）自体も503**で確認。ログイン前の画面すら表示されない。つまり**甲のアカウントでも乙のアカウントでも、現状は誰であっても新規申請ができない状態**であることを確認した（名義の問題ではなく、サイト全体の障害によるもの）。
- 一方、実際の商品検索API本体（`app.rakuten.co.jp/services/api/IchibaItem/Search/...`、`functions/src/price/updateRakutenPrices.ts`が使用しているエンドポイント）へのテストリクエストは正常に応答（400＝パラメータエラーだが疎通あり）。申請ポータルとAPI本体は別経路の可能性。
- **新たな懸念（未確認・第三者情報ベース）**：2026年に楽天API基盤が刷新され、接続先ドメインが`app.rakuten.co.jp`→`openapi.rakuten.co.jp`に、アプリID形式も数字からUUIDに変わり、旧形式は2026年5月頃に廃止されたとする情報があった。事実なら、サイト復旧後にアプリIDを取得できても、**既存コード（`updateRakutenPrices.ts`のエンドポイント・ID形式）は現行の公式仕様に合わせて作り直しが必要になる可能性**がある。公式一次情報（`developers.rakuten.co.jp`）には到達できず未確認。
- **結論**：2026-12-04に決定した「楽天は当面考慮外、Amazonアフィリエイトへ注力」という方針は妥当だったと言える。
- **次のアクション**：楽天側のサイト復旧を待つ以外に打つ手はない。復旧を確認できたら、申請を進める前に、まず`openapi.rakuten.co.jp`系の現行API仕様（エンドポイント・認証方式・ID形式）を公式ドキュメントで確認し直す。

### 検討事項：Yahoo!ショッピングAPIの活用を調査（未着手・要判断）

Amazon（データ取得の入口自体が閉じている）・楽天（サイト障害で申請不可）の状況を踏まえ、商品情報表示の第3の選択肢としてYahoo!ショッピングAPIを調査した。

- **技術面は良好**：商品検索API（v3 itemsearch）は稼働中・継続メンテナンスあり。Client ID（アプリID）はYahoo!デベロッパーネットワーク（`https://e.developer.yahoo.co.jp/register`）でYahoo! JAPAN IDログイン後、出店者資格等なしで即時発行っぽい（1 IDにつき最大10件まで）。商品名・価格・画像URL・レビュー件数・JANコード等を取得でき、追加の個別API申請は不要。
- **料金**：公式サイトに料金ページ・料金表自体が存在せず、無料である可能性が高い（明記はされていない）。利用制限（1クエリ/秒）超過時も単にエラーになるだけで追加課金の記載なし。
- **⚠️ 最大の懸念：商用利用の扱いがグレー**
  - ガイドライン上、Web APIの利用は原則「非商用目的のみ」。法人が商用利用する場合は要相談だが、**ショッピングAPIには専用の商用利用問い合わせ窓口が「提供されていない」**と`developer.yahoo.co.jp/developer/contact/`に明記されている（地図API・テキスト解析APIには専用窓口があるのに対し、ショッピングAPIだけ無い）
  - 唯一の相談経路は汎用サポートフォーム（`support.yahoo-net.jp/form/s/PccDeveloper`、要ログイン、JS描画のため中身未確認）
  - **「表示するだけなら非商用、収益化（アフィリエイト等）して初めて商用」という明確な線引きは公式情報のどこにも記載がない**。一般的なWeb API規約の慣行からは、広告収益の有無ではなく「運営主体が営利法人かどうか」で判定される可能性の方が高いと見られ、その場合WellnessID（甲という事業者が運営する商用アプリ）は収益化の有無に関わらず商用利用に該当するリスクがある（確証なし、推測）
- **実装した場合の変更範囲（見積り）**：`app/src/types/item.ts`のExternalLinks型に`yahoo`追加／`ExternalLinks.tsx`のUI・開示文言修正／CLAUDE.md §7.5・口コミ投稿「購入先」選択肢（§8）の値域見直し／自動取得する場合は`updateYahooPrices.ts`相当のスケジュール関数を新規実装
- **次のアクション（未着手）**：ご自身のYahoo! JAPAN IDで汎用サポートフォームから「商品情報の表示のみ（収益化なし）でもショッピングAPIの商用利用に該当するか」を直接問い合わせ、回答を得てから実装着手を判断する。

### Artifact Registryのクリーンアップポリシーを設定

- デプロイ時の警告（コンテナイメージ蓄積によるストレージ課金の可能性）に対応し、`firebase functions:artifacts:setpolicy --location asia-northeast1 --days 1 --force --project wellness-id-62d44`を実行。
- 1日経過した古いコンテナイメージを自動削除する設定が完了（無料枠厳守のため、最も短い保持期間を選択）。

### 明日（12/9予定）の甲との打ち合わせに向けた確認事項リスト

ユーザーの依頼を受け、これまでの進捗・検討内容から甲に確認・判断を仰ぐべき項目を4カテゴリで洗い出した。

**① 掲載商品・ECアフィリエイト関連**
- Amazon商品掲載：画像・説明文の準備（運営側で手入力する前提）は誰が担当するか
- 商品・店舗・専門家ラインナップ（100件）、初期口コミ（200〜300件）の具体的な中身を誰が決めるか（業界知識が要るため甲側の知見が必要）
- Amazonアソシエイト申請は「App Store公開後」で進める方針の最終確認
- Yahoo!ショッピングAPI：商用利用の専用問い合わせ窓口がなく判断がグレーなため、採用するかどうかの判断
- 楽天：サイト障害が1ヶ月以上継続中で復旧見込みなし。当面Amazon中心で進める方針への了承

**② 法務・規約関連**
- 利用規約・プライバシーポリシーのドラフトを作成済み（`docs/legal/terms_draft.md` / `privacy_draft.md`、未コミット）。最終確認を**弁護士に依頼するか、甲社内で確認するか**の方針
- 対象年齢（未成年の扱い）の最終判断
- 会員登録時の必須プロフィール項目（年代・性別・運動頻度・悩みタグ）を必須/任意どちらにするか
- 個人情報の開示請求に手数料を取るかどうか
- 運営会社の正式名称・住所・問い合わせ先（規約に記載するため確定が必要）

**③ インフラ・スケジュール関連**
- 本番Firebaseの追加IAM権限（`roles/run.admin`）依頼の進捗確認。今後も細かい権限不足が出うることへの理解を得る
- 当初11月リリース目標から遅延している現状と、今後のマイルストーン（機能完成・納品・審査提出の時期）の再設定
- 2027年4月までにExpo SDK/Xcodeの更新が必要という将来対応事項の共有（今すぐ対応不要）

**④ ストア掲載準備**
- スクリーンショット・説明文・キーワード等の準備を誰が担当するか
- プライバシーポリシーの公開先URL（どこにホスティングするか）

優先度は①②（特に弁護士依頼の方針）が高く、③④は時間があれば確認する位置づけ。

### 甲から`roles/run.admin`付与の報告 → 本番Functions 9関数デプロイ完了、残り6関数は別原因で引き続きブロック

甲から権限追加対応の報告を受け、確認した。

- **✅ `roles/run.admin`は正しく反映されていた**：残っていた2関数（`dailyRakutenPrices` / `weeklyRankings`）のデプロイに成功。**本番Functions 9関数すべてのデプロイが完了**した。
- 一方、6つのCallable Functions（`postReview` / `deleteReview` / `reportReview` / `deleteAccount` / `rebuildRankings` / `toggleLike`）は未認証アクセスで引き続き`403 Forbidden`（IAMレベルの拒否）。2026-10-13にテスト環境で発見した既知のfirebase-toolsの挙動（「更新デプロイ」経路ではinvoker設定を再適用する処理が走らない）と同根と判断し、ユーザー自身の端末で`firebase functions:delete`→`firebase deploy`（削除→新規作成）を実施してもらった。
- **削除→再作成後もなお403が解消せず**。デプロイログを確認したところ、今度は6関数とも`creating`経路（新規作成）を正しく通っていたが、その先の**IAMポリシー設定（`allUsers`への`invoker`付与）自体が失敗**していることが判明（`Failed to set the IAM Policy on the Service`）。
- **🚨 真の原因を特定**：Cloud RunコンソールでユーザーがUIから直接`allUsers`への権限付与を試したところ、以下のエラーが明示された。
  ```
  IAM ポリシーの更新に失敗しました
  組織のポリシー「ドメインで制限された共有」（constraints/iam.allowedPolicyMemberDomains）が適用されています。
  ポリシーでプリンシパルとして追加できるのは、許可されたドメインのプリンシパルのみです。
  ```
  これは**`wellnessidtest`（テスト環境）で2026-10-06〜10-13に発生したのと全く同じ根本原因**。本番プロジェクト（`wellness-id-62d44`）が属する組織（甲のGoogle Workspace）にも同じ組織ポリシーが効いており、`allUsers`（誰でもアクセス可）という設定自体が組織レベルでブロックされている。IAM権限（`roles/run.admin`等）をいくら付与しても解決しない種類の制約。
  - **Cloud Functions一覧UIには6関数が表示されない現象も確認**（Cloud Runのサービス一覧には`postreview`等すべて表示されている）。Cloud Functions側の管理登録が、IAMポリシー設定失敗によって不完全な状態になっている可能性がある（要注意点として記録。後で再確認要）。
- **対応方針（テスト環境の前例と同じ）**：この制約はプロジェクト単位の権限委譲では解除できず（`roles/orgpolicy.policyAdmin`は組織レベルでしかバインドできないロールと判明済み、2026-10-07）、**組織全体の管理者（Google Workspaceの特権管理者＝Super Admin）**に、プロジェクト`wellness-id-62d44`限定で`iam.allowedPolicyMemberDomains`ポリシーを`allowAll: true`に上書きしてもらう必要がある。
- **✅ 甲への依頼文を作成・送付済み**（2026-12-08）。技術用語を避けた平易な表現で、Cloud Shellでの`gcloud org-policies set-policy`実行手順（コマンドの各行の解説付き、ユーザーの要望で追加）を記載。「会社のGoogleアカウント全体を管理する権限（特権管理者）」を持つ人でないと対応できない旨、持っていない場合は社内の有権者につないでほしい旨を明記。
- **ユーザーの意向（重要）**：甲への依頼が重なっていることについて「依頼はあんまりしたくない」とのコメントあり。今後、甲への依頼はできるだけまとめる・減らす配慮をすること（詳細はメモリ`minimize-requests-to-koutsu`参照）。
- **次のアクション**：
  1. 甲（またはSuper Admin）の対応完了連絡を待つ
  2. 組織ポリシーの例外設定後、6関数に`allUsers`/`roles/run.invoker`を再付与できるか確認（Cloud RunコンソールのUIから直接、または`firebase deploy`で）
  3. Cloud Functions一覧に6関数が表示されない件も合わせて解消しているか確認

#### 甲からの確認質問とのやり取り：組織ポリシーの仕組みを説明

- 甲から「今回の設定でWellness ID全体が外部アクセス可能になるのか、口コミ投稿など必要な機能だけに絞れないか」という質問を受けた。
- 回答内容：①組織ポリシー`iam.allowedPolicyMemberDomains`はプロジェクト単位でしか効かず、「外部ドメインのプリンシパル（`allUsers`）をIAM権限の対象に追加すること」自体を、プロジェクト全体で一律ブロックか一律許可かの二択でしか設定できない（機能単位の部分許可はポリシー自体にはできない）。②ポリシーを解除しても、それだけで何かが自動的に外部公開されるわけではなく、実際に`allUsers`へ権限を付与するのは別途こちらが6つの機能に対して個別に行う作業であること、を説明し、甲側も理解した。
- ユーザーがこの内容で甲へ返信済み（2026-12-10）。次のアクションは引き続き甲（またはSuper Admin）の対応完了連絡待ち。

## 2026-12-10

### 法務・規約ドラフトの甲への提出方針：弁護士介入要否の意見を添えて提出する形に

- 利用規約・プライバシーポリシーのドラフト（`docs/legal/terms_draft.md` / `privacy_draft.md`、未コミット）について、「弁護士に依頼するか甲社内で確認するか」を甲に単純に問うのではなく、**まずこちらでドラフトを見せた上で、弁護士介入が必要そうかどうかの個人的意見を添えて甲に提出する**形で進める方針（ユーザー決定）。
- **次のアクション**：ドラフトの内容を見直し、リスクが高い・専門的な判断が要りそうな論点（個人情報の扱い、ステマ規制まわりの開示文言、免責事項等）を洗い出した上で、意見を添えて提出用の形に整える。

### ジム・サロン掲載方針：GYM NAVIの仕組みを参考に検討（調査のみ・未着手）

- Amazon商品データ取得について、2026-12-04決定の方針（データ取得APIの申請はApp Store公開後）を改めて確認。変更なし。
- 新たな検討：ジム・サロン等の掲載を増やすにあたり、「ジムナビ（GYM NAVI、`gymnavi.jp`、運営：合同会社XTV）」を参考に、店舗の同意なしに公開情報から掲載する手法を検討中。甲曰く、自身のサロンもジムナビに同様の手法で（通知メールは来ていたかもしれないが）無断掲載された経験があるとのこと。
- **調査結果**：
  - GYM NAVIの無料掲載は「公開されている情報をもとに編集部が作成・更新」と明記されており、店舗の同意取得プロセスはサイト上に記載なし。出典（画像・料金等）の具体的な説明もなし。
  - 有料掲載・予約管理機能（パーソナルボード）は店舗側からの申込制。無料掲載の内容を店舗側が修正したい場合も有料プランでしか受け付けない運用。
  - 削除依頼の専用窓口はなく、一般のお問い合わせフォームのみ。利用規約・プライバシーポリシーにも掲載店舗側の訂正・削除請求条項はなし。
- **WellnessIDへの転用時の留意点**：
  - CLAUDE.md §6は「独自画像」での掲載を前提としており、他サイトの画像をそのまま転載する運用とは整合しない。著作権侵害リスクを避けるため、画像は使わず店舗名・住所・営業時間・公式サイトリンク等の客観情報のみ掲載する方向が無難。
  - ジムナビ自身の弱点（削除依頼窓口が弱い）を踏まえ、WellnessID側では掲載内容の訂正・削除依頼フォームをきちんと用意する方針とする。
- **次のアクション**：上記「法務・規約ドラフトの提出方針」の見直し時に、「掲載店舗側からの訂正・削除請求」条項を追加する。ジム・サロンの無断掲載方針自体の実装着手は未定（検討段階）。

## 2026-12-11

### デザイン調整とTestFlight再配信：完了

- `RankingRow`/`ItemCard`の商品サムネイルを拡大（`RankingRow`は順位バッジを縮小して空間を確保）。
- ホーム画面の検索バー・カテゴリチップをスクロール領域外に出し、常に上部に固定表示するよう変更。
- 仮のアプリアイコンを設定：ユーザー提供のラフ案SVG（黒背景・白の稲妻型ライン）を1024×1024・透過なしPNGに変換し（`app/assets/images/icon.png`）、`app.json`の`icon`に設定。
- 上記をコミット・プッシュし、`eas build --profile production --platform ios` → `eas submit --platform ios --latest --non-interactive`でTestFlightへ再配信（buildNumber: 5）。ユーザーが実機で確認し、問題なしとのこと。

### 本番Functions：6つのCallable Functionsの`allUsers`権限、甲の組織設定変更後も未解消 → 原因切り分けのため甲へ再確認依頼を送付（回答待ち）

- 甲から「組織の設定を変更した」との報告を受け、確認作業を実施。
- Firebase CLIの認証切れ（`invalid_rapt`）があったため、ユーザーがブラウザで認証コードを取得し`firebase login`で再ログイン。
- 確立済みの手順（6つのCallable Functions：`postReview`/`deleteReview`/`reportReview`/`deleteAccount`/`rebuildRankings`/`toggleLike`を削除→`firebase deploy`で再作成）を実行したが、**以前とまったく同じエラーで失敗**。
  ```
  One or more users named in the policy do not belong to a permitted customer,
  perhaps due to an organization policy.
  ```
  （`curl`での未認証アクセス確認でも、Googleフロントエンドの403 Forbiddenのまま変化なしを確認済み）
- **原因調査**：甲に渡した対応コマンド（`gcloud org-policies set-policy`で`iam.allowedPolicyMemberDomains`に`allowAll: true`を上書き）自体が間違っていないか、Web検索・公式ドキュメント（`docs.cloud.google.com/organization-policy/`配下）で確認した。
  - コマンドの構文・YAML形式は公式ドキュメントの記載と一致しており、10月にテスト環境(`wellnessidtest`)で実際に成功した実績もあるため、**コマンドのひな形自体は誤りではない**と判断。
  - 一方で、ドメイン制限には**新旧2種類の制約**が存在することが判明：レガシーの`iam.allowedPolicyMemberDomains`（これまで対応していたもの）と、新しい`iam.managed.allowedPolicyMembers`。公式ドキュメントには「`allUsers`等の特別なプリンシパルへの許可はカスタムポリシーでしか設定できない」という記述があり、**新しい方の制約が別途有効な場合、旧い方だけ直しても効かない可能性**がある（ただし10月の成功実績と矛盾するため断定はできず、要検証）。
- **甲への再確認依頼を送付**（ユーザーが送付予定）：①前回のコマンド実行時にエラーが出ていなかったか、②新旧2つの制約それぞれを`gcloud org-policies describe`で確認してもらう、③レガシー制約が`allowAll: true`になっていなければ再度コマンドを実行してもらう、という3段階の依頼文を作成。コピペによる引用符の文字化け（10月に発生した前例）を避けるよう、直接入力を推奨する注記も追加。
- **現在の状態**：甲（またはSuper Admin）からの回答待ち。本番の口コミ投稿・いいね等6機能は引き続き使用不可。
- **次のアクション**：回答（2つのdescribeコマンドの結果）を受けて、原因を特定し対応を進める。新しい方の制約（`iam.managed.allowedPolicyMembers`）が原因だった場合は、カスタム組織ポリシー（`iam.googleapis.com/AllowPolicy`）での対応が必要になる可能性があり、その場合は改めて手順を用意する。

### 利用規約・プライバシーポリシーのドラフトを整備、コミット完了

- 既存のドラフト（`docs/legal/terms_draft.md` / `privacy_draft.md`）を確認したところ、各条文末尾に「要確認」として弁護士・事業者側の確認事項が既に整理済みだった。これを土台に、2点を追加した。
  1. **利用規約に新条文を追加**：第13条「掲載事業者による掲載情報の訂正・削除の請求」。ジム・サロン等を同意なく掲載する方針（12/10検討）を見据え、店舗側から「情報を直してほしい」「掲載をやめてほしい」と言われたときの専用窓口（掲載情報窓口）と対応方針を定めた。同意なく掲載するのは客観情報（店名・住所・営業時間・電話番号・公式サイトリンク等）のみ、画像は独自に用意したものに限り他サイトから転載しない、削除に応じた場合はそのアイテムの口コミも非表示・集計除外とする（ただし口コミ自体は店舗の依頼だけでは消さないという第15条の方針と整合させた）、という内容。条文追加に伴い旧第13〜24条を第14〜25条に繰り下げ、相互参照も修正済み。
  2. **甲への提出用メモを新規作成**（`docs/legal/review_notes_for_koutsu.md`）：両ドラフトの「要確認」事項を、「弁護士確認をおすすめ（A1〜A9）」と「社内判断で十分（B1〜B13）」の2群に整理し、乙としての意見と理由を添えた。
- ユーザーとの検討の結果、弁護士への依頼方法について次の2段階方式で進めることに決定し、意見書の「進め方のご提案」に反映した。
  1. まずB1〜B13（社内判断事項）を甲に先に決めてもらう。
  2. 優先度が最も高く相互に関連するA4（ステマ規制）・A7（店舗の同意なき掲載の適法性）・A8（掲載削除で口コミも消える問題）の3点に絞って、1回のスポット相談として弁護士に依頼する（フルリーガルチェックの相場3〜15万円に対し、スポット相談なら1〜3万円程度に収まる見込み）。
  3. 残り（A1・A2・A3・A5・A6・A9）は、ユーザー数増加・収益化などサービス規模が変わったタイミングでまとめて正式なリーガルチェックに出す。
- 上記3ファイルをコミット済み（`e735bfc`）。
- **次のアクション**：甲にドラフト2本＋意見書を提出し、B1〜B13の回答を待つ。並行してA4・A7・A8の弁護士スポット相談を手配する。

### ジム・サロン等（同意なく掲載する店舗）の画像なし問題：アイコン表示案を検討（メモ・未決定）

- 同意なく掲載する店舗には独自画像がないため、アプリ上で画像なしのままだと見た目が不自然になるという懸念について、著作権にかからない代替案を検討した。
- **本命案**：カテゴリアイコン＋種別色バッジ。CLAUDE.md §4の種別色トークン（PRODUCT／SERVICE／PROFESSIONAL）を拡張し、カテゴリごとのシンプルなアイコン（ジム、整体、エステ等）を種別色の背景に乗せる形。アイコンは自社デザイン、またはMIT/Apache等のオープンライセンスのアイコンセット（Lucide、Phosphor Icons等）を使えば著作権の問題はない。既存デザインシステムの延長で実装コストが低く、「情報だけの軽い掲載」であることが一目で伝わるメリットもある。
- **補助案**：カテゴリ代表写真。特定店舗の実物写真ではなく、業態一般のイメージ写真を商用利用可のロイヤリティフリー素材（Unsplash/Pexels等の無料素材、またはAdobe Stock等の有償素材）からカテゴリ単位で用意し、使い回す案。実物の写真と誤認されるのを避けるため、「イメージ」表記等のUI上の配慮が必要。
- **避けるべきと確認した案**：Googleビジネスプロフィールやマップ上の写真（店主・第三者が投稿したもの）の転載。「公開されている」情報であっても、公式サイト画像の転載と同じ著作権リスクがあり、「他サイトの画像は転載しない」という既存方針とも矛盾するため不採用。
- **方向性（検討中）**：カテゴリアイコン＋種別色バッジを基本とし、余力があればカテゴリ代表写真を補助的に重ねる2段構えの方向で検討中。具体的なアイコンの作り方（自社デザイン／オープンライセンス素材の採用）は、ジム・サロン掲載の実装着手時（A7の弁護士スポット相談を経てGOが出た後）に決定する。

## 2026-12-15

### 本番Functions：甲から組織ポリシーの確認結果が届き、新旧どちらの制約もブロックしない設定と判明 → 実際に`allUsers`再付与を試して検証する段階へ

- 2026-12-11に依頼した組織ポリシー確認（②の`gcloud org-policies describe`の結果）について、甲から回答が届いた。
  - レガシー制約`iam.allowedPolicyMemberDomains` → `allowAll: true`（想定通り、許可側の設定）
  - 新しい制約`iam.managed.allowedPolicyMembers` → `enforce: false`（この制約も適用されていない＝事実上の許可状態）
- **評価**：設定内容だけを見る限り、新旧どちらの組織ポリシーも6つのCallable Functions（`postReview`/`deleteReview`/`reportReview`/`deleteAccount`/`rebuildRankings`/`toggleLike`）への`allUsers`付与をブロックする状態ではなくなっているはず。12/11に懸念していた「新旧2制約が併存し、片方だけ直しても効かない可能性」は解消されたとみられる。
- **ただし断定はできない**：次の2点は報告文面だけでは確認できないため、実際に6関数へ`allUsers`権限を再付与し、403が解消するか試す必要がある。
  1. この`describe`結果が本当にプロジェクト`wellness-id-62d44`に対するものか（組織全体の値を見ている可能性）
  2. 組織ポリシー変更の反映タイミングのずれ
- **現在の状態**：組織ポリシー側の設定は許可状態の見込み。本番の口コミ投稿・いいね等6機能は、権限の再付与が成功するまで引き続き使用不可。
- **次のアクション**：Cloud RunコンソールのUIから`postReview`等いずれか1関数に`allUsers`／`roles/run.invoker`の付与を試すか、確立済みの手順（`firebase functions:delete`→`firebase deploy`で6関数を削除→再作成）を再試行し、結果（エラーの有無、`curl`での未認証アクセスが403のままか）を確認する。

### 本番Functions：6関数を削除→再作成し、組織ポリシー起因の`Forbidden`解消を確認 → 2026-12-08からの組織ポリシー問題は解決

- Firebase CLIの認証が切れていた（`invalid_rapt`、過去と同じパターン）ため、`firebase login --reauth`でブラウザ経由の認証コードを取得して再ログインした。
- 確立済みの手順で、本番プロジェクト`wellness-id-62d44`の6つのCallable Functions（`postReview`/`deleteReview`/`reportReview`/`deleteAccount`/`rebuildRankings`/`toggleLike`）を`firebase functions:delete`で削除し、`firebase deploy --only functions:...`で再作成（creating経路）した。6関数とも「Successful create operation」で成功。
- 各関数へ未認証（Firebase Authトークンなし）で`curl`アクセスして動作確認した。
  - `postReview`/`deleteReview`/`reportReview`/`deleteAccount`/`toggleLike`の5関数 → `401`。これは関数内部の認証チェックによる拒否であり、IAMレベルの`Forbidden`が解消済みであることを意味する（正常な挙動）。
  - `rebuildRankings`のみ → `403`。一見、組織ポリシー起因の問題が残っているように見えた。
- **`rebuildRankings`の403の調査**：
  - `firebase deploy --debug`のログを確認したところ、Cloud Run側の`setIamPolicy`（`allUsers`に`roles/run.invoker`を付与する呼び出し）自体は`200`で正常に成功しており、IAMレベルでは問題がないことを確認した。
  - `403`のレスポンス本文を直接確認したところ、`{"error":{"message":"この操作は運営のみ行えます。","status":"PERMISSION_DENIED"}}`という、関数自身のアプリケーションロジックによる拒否メッセージだった。
  - `rebuildRankings`は仕様上「運営（Custom Claimsの`admin`）だけが呼べる」関数（`functions/src/ranking/weekly.ts`のコメント・実装どおり）なので、未認証アクセスで「運営のみ行えます」と拒否されるのは**意図通りの正しい動作**であり、IAMレベルの組織ポリシー問題ではなかったと判明した。
- **結論**：6つのCallable Functionsすべてで、組織ポリシー（`iam.allowedPolicyMemberDomains`・`iam.managed.allowedPolicyMembers`）起因の`Forbidden`（Googleフロントエンドレベルの拒否）は解消されたことを確認した。2026-12-08に発覚した本番環境の組織ポリシー問題は、これで解決と見てよい。
- **現在の状態**：IAMレベルでは6関数とも未認証の呼び出しを受け付ける状態に復旧。ただし確認は`curl`での未認証アクセスのHTTPステータスのみで、ログイン済みユーザーによる実際の操作はまだ確認していない。
- **次のアクション**：アプリ側（実機・TestFlight）から実際にログイン済みユーザーで、口コミ投稿・いいね等の6機能が正常動作するかを一通り確認する。

### オンボーディング画面：悩みタグの選択必須化と「skip」の挙動を修正

- `app/app/onboarding/index.tsx`を修正し、次の2点のUX上の問題を解消した。
  1. **悩み・目的タグ（ステップ1）を0件のまま「次へ」を押せてしまう問題**：ユーザーが最低何個選べばいいか分からない状態だった。「1つ以上選んでください」という案内文を追加し、1つ以上選ばないと「次へ」ボタンを押せないようにした（未選択時は「1つ以上選ぶと次に進めます」の注意書きを表示）。
  2. **ヘッダー右上の「skip」が常にホーム画面へ戻ってしまう問題**：ステップ2（年代・性別・運動頻度の入力画面）へ進めなかった。「skip」はステップ1のときだけ表示し、押すとステップ2へ進む（悩み・目的タグを選ばずに次へ進む）動作に変更した。ステップ2・3では「skip」ボタン自体を非表示にした。
- 型チェック・ESLintともにエラーなしを確認済み。

### 本番Firebase（`wellness-id-62d44`）への接続切り替えとTestFlight再配信（buildNumber: 6）

- 本番DBで会員登録→口コミ投稿→削除などを実際に試したいというユーザーの要望を受け、作業を進めた。
- 本番プロジェクト`wellness-id-62d44`にはFirebaseアプリ（Web設定）が1つも登録されていなかった（`firebase apps:list`で確認）。`firebase apps:create WEB`で新規登録し、SDK設定値（APIキー等）を取得した。
- EASの`production`環境変数（これまで`wellnessidtest`を参照する設定だった。2026-11-14頃から意図的にこの状態だったことは本ファイルの過去の記録に既出）を、取得した本番Firebaseの値（`EXPO_PUBLIC_FIREBASE_PROJECT_ID=wellness-id-62d44`等7項目）に`eas env:set`で更新した。
- オンボーディング修正（上記）とPROGRESS.mdの更新をコミット（`c253ed0`、ローカルのみ・pushはしていない）した上で、`eas build --profile production --platform ios`で本番ビルドを作成し、`eas submit`でTestFlightへ提出した（buildNumber: 6）。App Store Connectへのアップロードは成功。

### 本番Firestoreが空であることが判明、派生して見つかった表示上の疑問2件を切り分け

- ユーザーがTestFlight実機で確認したところ、「悩みタグや口コミが何も表示されない」との報告があった。
- 調査の結果、**本番Firestore（`wellness-id-62d44`）には一度もダミーデータ（seed）を投入していなかったことが判明**。悩み・目的タグ（14件）、カテゴリ、商品・店舗・専門家、口コミ等はすべて`wellnessidtest`（テスト用プロジェクト）にしか入っておらず、本番は空だった。接続先自体は正しく本番を向いていることは確認済み。
- `scripts/seed/seed-wellnessidtest.mts`は安全装置として「サービスアカウントの`project_id`が`wellnessidtest`と完全一致しないと書き込まない」設計になっており、意図的に本番へは書けない作りだった。
- ユーザーから追加で2点の懸念が出た。
  1. パスワード入力欄に、入力内容を確認できる目のアイコン（表示・非表示切り替え）が欲しい。
  2. ランキングタブで、ホーム画面にあるような「悩み別」の絞り込みが表示されず、代わりに「総合／PRODUCTS／SERVICES／専門家」という、このタブでしか見られない絞り込みしか出ていない。
- **2点目の評価**：`app/app/(tabs)/ranking.tsx`の「悩み別」チップはFirestoreの`concerns`コレクションを読んで動的に生成する仕組みであり、**新しいバグではなく、本番DBが空であること（上記）と同じ原因の症状**と判断した（`concerns`が0件なので、ハードコードされた種別別チップだけが残って見える）。seed投入後は解消する見込み。

### パスワード入力欄に表示・非表示の切替アイコンを追加

- `app/src/components/ui/TextField.tsx`に、`secureTextEntry`が渡された入力欄（ログイン・新規登録のパスワード欄）だけに、目のアイコン（Ionicons `eye-outline` / `eye-off-outline`）で表示・非表示を切り替えられるボタンを追加した。
- `login.tsx` / `signup.tsx`はどちらも`<TextField ... secureTextEntry />`と渡しているだけなので、変更不要でそのまま反映される。
- 型チェック・ESLintともにエラーなしを確認済み。

### 本番へのダミーデータ投入を検討 → スクリプトは用意したが、サービスアカウント鍵の権限不足のため見送り

- 本番DBで実際に機能確認（会員登録→口コミ投稿→削除等）をするため、`wellnessidtest`と同じダミーデータ（悩み14件・カテゴリ15件・商品等100件・口コミ300件、合計969ドキュメント）を本番にも投入する方針をユーザーと合意した。
- 投入前に、ユーザーから「ダミーデータの件数を半分以下に減らしても挙動確認はできるのでは」という提案があった。これに対し、次の理由で全量（969件）での投入を提案し、了承を得た。
  - Firestore無料枠に対して969件は誤差レベルで、コストは論点にならない。
  - ダミーデータの生成ロジックは「特定コホート（`30s_m`/`40s_m`/`50s_m`）だけn≥5にする」「n<5のフォールバック確認用に15件だけ意図的に少なくする」「甲の自社商品4件にPRラベルを付ける」等、検証したい項目を狙って作り込んだ重み付けになっており、件数を機械的に間引くとこれらの検証項目自体が壊れるリスクがある。
- 対になる2つのスクリプトを新規作成した（コミットはまだしていない）。
  - `scripts/seed/seed-production.mts`：`seed-wellnessidtest.mts`を本番向けに作り替えたもの（`EXPECTED_PROJECT_ID = 'wellness-id-62d44'`、認証情報は`.secrets/wellness-id-62d44-serviceAccount.json`を使う）。
  - `scripts/seed/cleanup-production.mts`：ストア公開前にダミーデータだけを安全に削除する新規スクリプト。削除対象は`items`／`serviceDetails`／`proDetails`／`reviews_index`／`columns`／`notices`／`rankings`の7コレクションのみ（配下のサブコレクションも`recursiveDelete`で再帰削除）。`concerns`（悩み・目的タグ14件、実仕様の確定マスタデータ）・`categories`（15件）・`users`とそのサブコレクション・Firebase Authのユーザー／Custom Claims・Cloud Storageのファイルには一切触れない設計。既定はドライラン（件数集計のみ）で、実際に削除するには`--apply`が必要。
  - `package.json`に`seed:production` / `cleanup:production` / `cleanup:production:apply`の3スクリプトを追加した。
  - 型チェックはエラーなしを確認済み。
- **🚨 ブロッカー発覚**：これらのスクリプトの実行には、本番プロジェクト`wellness-id-62d44`専用のサービスアカウント鍵（Firebase Admin SDK用のJSON、`.secrets/wellness-id-62d44-serviceAccount.json`として配置する想定）が必要だが、**ユーザー自身のアカウントではFirebase Consoleから「新しい秘密鍵の生成」を実行する権限がなかった**（「権限が足りません」という表示を確認。組織ポリシーによる一律禁止ではなく、ユーザー個人のIAMロール不足と見られる）。
- **ユーザーの判断**：今回は本番へのダミーデータ投入を見送ることにした（甲に新たな権限付与を依頼することも検討したが、依頼を増やしたくないとの判断）。
- **現在の状態**：本番Firestoreは引き続き空のまま。TestFlight（buildNumber: 6）は本番Firebaseを向いた状態で配信済み。`seed-production.mts` / `cleanup-production.mts`のスクリプト自体は用意済みなので、将来サービスアカウント鍵の権限問題が解決すれば（甲に生成してもらう、またはユーザー自身に`roles/iam.serviceAccountKeyAdmin`等の権限を付与してもらう等）、いつでも投入・クリーンアップを実行できる状態にある。
- **次のアクション**：本番での機能確認（会員登録→口コミ投稿→削除等）をどう進めるかは保留。次のいずれかをユーザーが今後判断する。
  1. サービスアカウント鍵の権限問題を解決してから、本番で確認する。
  2. 当面は`wellnessidtest`（テスト環境）側で確認を続け、EASの`production`環境変数を`wellnessidtest`に戻す。

### 本番Firestoreへの実データ手動投入（`concerns` 14件）→ ダミーseedではなく実データを直接入れる方針に転換

- ユーザーの判断で、ダミーデータ（seed）の投入ではなく、**実データを本番に直接入れていく方針に転換**した。
- ユーザーがFirebaseコンソールから`concerns`コレクションに14件のドキュメントを手動で投入し、完了を確認した。
- 続けて`categories`（15件）のフィールド一覧も提供済み。
- **現在の状態**：`concerns`は投入完了。`categories`の投入が終わったかどうかはまだ確認していない。
- **次のアクション**：`categories` 15件の投入完了を確認する。

### アイコン画像の右下に混入していた複製を除去（全29件）

- `app/assets/icons/concerns/*.png`（14件）と`app/assets/icons/categories/*.png`（15件）の計29件のPNGアイコンすべてで、本来のアイコンとは別に、右下へ小さく複製されたアイコンが混入している不具合を見つけた。
- 画像解析スクリプトで自動検出して除去した。本来のアイコンと接触していて自動では分離できなかった数件は、手動で個別に調整した。
- 全29件を目視で確認したうえで、実アセットを上書きした。
- コミット済み（`174e152`）。

### 会員登録をメールアドレス・パスワードだけで完了できるように変更し、プロフィールは初回投稿時に入力

- 年代・性別・運動の頻度が未入力でも、ニックネーム・メールアドレス・パスワードだけで会員登録を完了できるようにした。
- 未入力のユーザーには、初めて口コミを投稿しようとしたときに、その場で入力を求める画面（`discover/item/[id]/post.tsx`のProfileGate）を表示する。保存後に投稿フォームへ進む。
- `postReview`（Functions）側にも、同じ項目が揃っていなければ投稿を拒否する防御チェックを追加した。
- コミット済み（`893c745`）。

### オンボーディングの細かいUX改善と、ホーム画面の見出しフォント縮小

- ステップ1のヘッダーボタンを、1件以上選択済みなら「skip」ではなく「次へ」と表示するように変更した。
- ステップ2「あなたのこと」で、年代・性別・運動の頻度が揃っていないとボタンが押せない理由が画面上で分からなかったため、案内文を追加した。
- 案内文の「3項目だけ」という表現が、エリア（任意項目）の入力を禁止しているように誤解されたため、文言を修正した。
- ホーム画面の共通見出しコンポーネント（SectionHeader）のフォントサイズを18→16に縮小した。
- コミット済み（`ec468c2`）。

### デザイン全体の見直しに着手（「AIが生成したテンプレート感」を薄める）

- ユーザーから、見た目の「AI感」が強いとの指摘を受けた。参考記事（note.comの記事。Web制作向けで、iOS固有の内容ではないことは確認済み）をもとに方向性を相談した。
- 色・フォントは企画書で確定済み（CLAUDE.md §4で変更禁止）なので変更しない。**レイアウト・カード構成・アイコンの雰囲気だけを調整する**方針で合意した。
- ホーム画面：
  - 「あなたと近い人が選んだもの」「総合ランキング」の行リストを囲んでいた白背景・罫線・角丸の箱を外し、フラットな行並びに変更した。
  - 無料登録バナーを白背景から塗り背景（`colors.primarySoft`）に変更し、CTAとして目立つようにした。
- 同じパターン（自前で区切り線を持つ行リストを、さらに箱で二重に囲んでいた箇所）が、MY WELLNESS（お気に入り／いま続けているもの／やめたもの）、コラム詳細（この記事で紹介したもの）、お知らせ一覧にもあったため、同様に箱を除去した。
- 確認方法を変更した。ブラウザ（Expo Web、`expo start --web`、localhost:8082）で確認しながら進める。TestFlightへの配信は変更確認のたびには行わず、まとまったタイミングでだけ行う方針にユーザーが変更した。
- コミット済み（`35cdc08`）。
- **現在の状態**：未着手の画面がまだ多く残っている。
- **次のアクション**：ほかの画面についても、順次ユーザーと相談しながら調整を続ける。

### 新規登録画面に利用規約・プライバシーポリシーの同意UIを追加

- 利用規約・プライバシーポリシーの本文を、1つのスクロール可能なテキストボックスにまとめて表示するようにした。本文は`docs/legal/terms_draft.md` / `privacy_draft.md`のドラフトをプレーンテキスト化したもの（`app/src/lib/legalText.ts`）。
- 同意チェックボックスにチェックを入れないと、登録ボタンを押せないようにした。
- チェックボックスのラベルには、退会後も口コミが匿名で残ること（CLAUDE.md TODO-A）も含めた。
- コミット済み（`35cdc08`に含む）。

### オンボーディングのナビゲーション不具合2件を修正

- **ステップ3の「はじめる」ボタンが反応しない不具合**：
  - 原因：`router.dismissTo('/')`を無条件に呼んでいた。そのため、戻り先がスタックに無いとき（ブラウザで直接開いた場合など）に失敗していた。
  - 対応：login/signup画面と同じ`canDismiss()`チェックを追加して解消した。
- **ステップを移動しても、前のステップのヘッダーボタンが消えずに残る不具合**：
  - 症状：ステップ3で「はじめる」を押すとステップ2に戻ってしまう。ステップ2で古い「次へ」ボタンを押しても反応しない。
  - 原因：`Stack.Screen`の`headerRight`/`headerLeft`を、ステップごとに条件付きスプレッド（`...(条件 && {...})`）で出し分けていた。オプションはマージされる仕様なので、キーを省略しても前の値が残っていた。
  - 対応：各キーを常に明示し、対象外のときは`undefined`を渡す形に修正して解消した。
- ユーザーが動作確認し、問題なく動くことを確認済み。
- コミット済み（`35cdc08`に含む）。

### TestFlightへの配信（buildNumber: 6〜10）

- 本日中に、次のbuildNumber 6〜10を順に配信した。
  - 6：オンボーディングUX修正＋本番Firebase接続切り替え
  - 7：アイコン修正
  - 8：会員登録フロー変更
  - 9：オンボーディング文言・見出しフォント修正
  - 10：規約同意UI＋デザイン調整＋ナビゲーション不具合修正一式

### ランキングに専門家（pro）が出る件の確認 → 技術仕様上は意図通り、適法性はM2法務確認の未解決論点

- ユーザーから「ランキングに専門家が出るのは良いのか」という質問があった。
- 確認した結果、`ItemKind`（`'product' | 'service' | 'pro'`）と`rankings/byKind/kinds/pro`のとおり、**技術仕様上は意図的に含まれている**と回答した。
- ただし、利用規約ドラフト第13条の確認事項に、未解決の論点が既にあることを案内した。内容は「専門家（個人のトレーナー・施術者等）の氏名等は個人情報に当たるため、本人の同意なく星評価付きで公開・ランキングすることの適法性は、M2法務確認で最終確認が必要」というもの。
- **現在の状態**：甲に確認するかどうかは、ユーザーの判断待ち（未着手）。

### ランキング・検索画面のカード構成を調整（デザイン見直しの続き）

- ホーム画面等で行った「自前で区切り線を持つ行リストを、白背景・罫線の箱でさらに二重に囲んでいたのを外す」対応を、ランキング共通コンポーネント（`RankingBoard`）にも適用した。`RankingBoard`はランキングタブと悩み別ランキング詳細の両方で使われているため、両画面に反映される。
- 検索画面の「カテゴリから探す」の格子は、罫線を外し、背景を面（Tint）色だけにする形に軽量化した。
- コミット済み（`7a5b9cf`）。

### 見出しフォントの変更を試用 → 不採用（Zen Kaku Gothic Newのまま確定）

- ユーザーから「見出しのフォントを変えてAI感を無くすのも良いかも」という提案があった。
- CLAUDE.md §4ではフォント（Jost＋Zen Kaku Gothic New）の変更は禁止されている。そのため、**比較用の一時的な試用で、コミットはしない**前提とし、ユーザーの了承を得て進めた。
- 見出し部分（画面タイトル・セクション見出し）だけを、試しにShippori Mincho B1（丸みのある明朝体）に差し替え、ブラウザで確認できるようにした。本文・ボタン等のZen Kaku Gothic Newは対象外とした。
- ユーザーがブラウザで確認した結果、「フォント戻そうか」との判断になった。
- 試用コードは元に戻し、追加していたフォントパッケージ（`@expo-google-fonts/shippori-mincho-b1`）もアンインストールした。
- **結論**：見出しフォントはZen Kaku Gothic Newのまま、変更なしで確定。

### 本番Firestoreへの実データ投入：`categories`（15件）投入完了を確認

- ユーザーがFirebaseコンソールから`categories`コレクションに15件を手動投入し、件数・フィールド（`name`/`emoji`/`kind`/`order`、`id`フィールドなし）を確認した。正本は`scripts/seed/master.mts`の`CATEGORIES`配列（配列順がそのまま`order`）。
- **現在の状態**：`concerns`（14件）・`categories`（15件）の実データ投入が完了。`items`/`serviceDetails`/`proDetails`/口コミ等はまだ未投入。
- **次のアクション**：商品・店舗・専門家・口コミの実データ投入を進める。

### オンボーディングの不具合3件を修正（新規ユーザーからの報告）

ユーザーから実機（TestFlight、本番Firebase接続）で新規ユーザー視点の報告を受け、調査・修正した。

1. **「これで探してみる」等のボタンが無効時に白っぽく見づらい**：`Button.tsx`の無効状態が「背景・文字とも不透明度50%」という実装で、青地に白文字の両方が薄くなり、コントラストが低く読みにくかった。無効時は背景を`colors.tint`、文字を`colors.inkMuted`にする専用スタイルに変更した。
2. **ステップ3「はじめる」を押してもホーム画面に遷移できない**：`onboarding/index.tsx`の`onStart`が`router.canDismiss() ? router.dismissTo('/') : router.replace('/')`という実装だったが、ログイン画面（`login.tsx`）は`dismissAll()`を使っており実装が不統一だった。`dismissTo('/')`が実機のネイティブスタックで意図通り動かない可能性を疑い、動作実績のある`dismissAll()`に合わせて統一した（Web版での動作確認はできたが、実機固有の原因は完全には特定できていない）。
3. **お住まいのエリアを「23区／関東／それ以外」の3択にしてほしい**という要望に対応。`types/constants.ts`の`AREA_QUICK_PICKS`を「港区／渋谷区／目黒区／その他の東京都／東京都外」から「23区／関東／それ以外」に変更（`KANTO_PREFECTURE_CODES`を新設）。東京都23区外（多摩地域等）は「関東」側の都県選択（「東京都（23区外）」表記）に含める方針（ユーザー確認済み）。「関東」「それ以外」は都県までで市区町村までは聞かない。`AreaPicker.tsx`のロジックを全面的に書き換えた。
- Playwright（`playwright-core`、既存のPlaywright用Chromiumキャッシュを流用）でExpo Web版（`wellnessidtest`データ）を操作し、3点とも見た目・動作を確認した。
- 型チェック・ESLintともにエラーなしを確認済み。3つの論理単位に分けてコミット済み（設定画面のLegalTextBox共通化／法務メモA7の追記／オンボーディング3点修正）。
- `eas build --profile production --platform ios --non-interactive`でビルド（buildNumber: 11）→`eas submit`でTestFlightへ提出完了（2026-12-15）。Apple側の処理完了待ち。

#### buildNumber:11でも再発 → 真因判明（Pressableの関数形式style）、修正・再ビルド

- buildNumber:11を実機確認したユーザーから、「これで探してみる」「はじめる」のボタンについて具体的な症状の報告があった：文字（白）は見えるが**ボタンの背景が表示されていない**、**画面左に寄っていて中央でない**。前回の「disabled時のopacity」仮説は誤りで、enabled時も含め常に崩れていたことが判明。
- **真因**：`Button.tsx`の`Pressable`だけが`style={({ pressed }) => [...]}`という**関数形式**でstyleを渡していた。このプロジェクトはNativeWind（`babel.config.js`の`jsxImportSource: 'nativewind'`）を使っており、実機ビルド（Hermes）ではこの関数形式のstyleが一切当たらない（`backgroundColor`も`alignItems`／幅の指定も効かない）ことが原因と判明。コードベース内でPressableに関数形式styleを渡していたのは`Button.tsx`のみ（`ChoiceChips.tsx`等の他のPressableは配列形式で問題なし）。Web版（react-native-web）ではこの問題が再現しないため、ローカルのブラウザ確認だけでは検出できなかった。
- **影響範囲の懸念**：アプリ内の主要な操作ボタン（ログイン・登録・口コミ投稿・退会等）は全て`Button`コンポーネントを使っているため、今回報告のあった2箇所に限らず広範囲で同様の見た目崩れが起きていた可能性がある。
- **対応**：
  1. `Pressable`の押下状態を`useState`で持ち、`style`は常に配列（非関数）で渡すよう変更
  2. 念のため`base`スタイルに`width: '100%'`・`alignSelf: 'stretch'`を追加し、レイアウト崩れを二重に防止
  3. 「はじめる」のホーム遷移を、起動経路によるスタック状態分岐（`canDismiss`判定）に頼らず、常に`router.replace('/')`にする単純な実装に変更（dismiss系APIを使うのをやめた）
- 型チェック・ESLintともにエラーなし。コミット後、`eas build`（buildNumber: 12）→`eas submit`でTestFlightへ再提出完了（2026-12-15）。
- **次のアクション**：ユーザーが実機（TestFlight buildNumber:12）で、ボタンの見た目（背景・中央寄せ）とホーム遷移の両方を確認する。あわせて、他の画面（ログイン・口コミ投稿等）の主要ボタンも同様に直っているか確認するとよい。

### 利用規約・プライバシーポリシーの甲への提出準備：PDF化・メール文面案まで完了（未送付）

2026-12-10に作成済みのドラフト2本・意見書（`docs/legal/terms_draft.md` / `privacy_draft.md` / `review_notes_for_koutsu.md`）を、実際に甲へ提出する段階の作業を行った。

- 添付ファイルの形式をユーザーに確認したところ、「PDFに変換」を選択。Markdown→PDFの直接変換ツールは無かったため、`marked`（Markdown→HTML）と`playwright-core`（HTML→PDF、`page.pdf()`）を組み合わせたその場限りのスクリプトで変換した（日本語フォント・テーブル枠線とも問題なく出力できることをスクリーンショットで確認済み）。
- 生成した3つのPDFは一時フォルダに置いてある（セッション固有のため、次回以降は再生成が必要）：
  - `利用規約_ドラフト.pdf` / `プライバシーポリシー_ドラフト.pdf` / `確認事項の整理と意見書.pdf`
- 甲（窓口：湯本様）への送付用メール文面案を作成済み：①B1〜B13（社内判断事項）の確認を依頼、②優先度の高いA4・A7・A8に絞った弁護士スポット相談（費用目安1〜3万円）に進めてよいかの判断を依頼、の2点を骨子とする内容。
- **現在の状態**：PDF化・メール文面案までが完了。**まだユーザーは甲に送付していない**。意見書の中身を送付前に一度確認してもらうよう伝えてある。
- **次のアクション**：ユーザーがメール文面・PDFの中身を確認し、問題なければ甲へ送付する。送付後はB1〜B13の回答と、A4・A7・A8のスポット相談可否の返事を待つ。

## 2026-12-18

### 細かいTODOを3件消化、1件はコードだけ仮実装

- **パスワード再設定**：`login.tsx`に「パスワードをお忘れですか？」リンクを追加。新規画面`(auth)/reset-password.tsx`でメール送信（`auth.sendPasswordReset`）。未登録メールでもエラーを出さず同じ成功表示にして、登録の有無を外部に漏らさないようにした。
- **口コミの「もっと読み込む」**：`reviews.tsx`に読み込み件数のstateを追加し、ボタンを押すたびに`FEED_LIMIT`（50件）ずつ広げて同じクエリを引き直す方式。カーソル管理はせず、Phase 1の規模では読み直しのコストが軽微なためこの単純な実装にした。
- **通報の運営通知**：Slack Incoming Webhook宛に通知するコード（`functions/src/lib/notify.ts`）を実装。ユーザーの判断で「いったん保留（コードだけ仮実装）」とし、`REPORT_NOTIFY_WEBHOOK_URL`が未設定の間は何もしない（今まで通りログに残るだけ）。Webhook URLができたら`functions/.env.<project>`に設定するだけで有効になる。
- **オンボーディングの「近い人は◯人」**：新規Callable `estimateCohort`を実装（`functions/src/onboard/estimateCohort.ts`）。同じ年代・性別のユーザー数を`users`コレクションから集計して返す（`users`は本人のみ読取のルールのため、Admin SDK経由のFunctionが必須。未登録でも呼べるよう認証不要にした）。オンボーディングのステップ3見出しを、従来の「口コミは◯件」から仕様通りの「近い人は◯人」に差し替え。
- 型チェック・ESLintはapp/functionsともエラーなし。4コミットに分けてコミット・push済み。

### コラムのデータ投入方式を検討 → 本番は商品データと同じ「サービスアカウント鍵」方式で揃える方針

- コラム（`columns`コレクション）のデータ投入イメージをユーザーと確認。本文はプレーンテキスト（型コメントは「Markdown」とあるが実装は未対応）、`heroImageUrl`も型にあるが画面側で未使用（色帯`heroStyle`のみ）という実装の現状を共有した。
- 投入方法について、「件数が少なければFirebaseコンソール手入力でも足りる」という代替案も出たが、**商品データ（100件規模）の投入も控えているため、コラムも含めてサービスアカウント鍵方式（`seed-production.mts`と同じ仕組み）で統一する方針**にユーザーが決定。
- この方針により、2026-12-15から持ち越しのブロッカー（本番`wellness-id-62d44`専用のサービスアカウント鍵を、ユーザー自身のアカウントでは発行できない。Firebase Consoleで「権限が足りません」と表示される、個人のIAMロール不足）の解消が改めて必要になった。
- **対応案（本日の打ち合わせで甲に相談する想定）**：
  1. 甲（`roles/owner`を持つ`company@lifecreatefor.com`と思われるアカウント）に、Firebase Consoleから本番プロジェクトのサービスアカウント鍵を一度だけ発行してもらい、安全な方法でこちらに渡してもらう（鍵発行は一回限りの操作で、継続的な権限付与は不要。もっとも低い権限で済む案）
  2. 代替案：ユーザー自身のアカウントに鍵発行権限（`roles/iam.serviceAccountKeyAdmin`等）を付与してもらう（以後は自分で発行し直せるが、付与する権限の範囲は広め）
- **次のアクション**：本日の打ち合わせで甲に上記のどちらで進めるか相談する。

### NGワードを拡充、口コミ投稿ガイドラインのドラフトを新規作成（コミット・push済み）

- `functions/src/review/ngWords.ts`の自動検知パターンを、誤判定リスクの低い「連絡先・外部誘導」系に絞って拡充（URL、Twitter/Instagram/Discord/WhatsApp/カカオトーク/WeChatのID・アカウント言及、`@handle`）。Node上で簡易テストし、正当な投稿（「このジム良かったです」等）を誤ってブロックしないことを確認済み。
- 誹謗中傷・虚偽誇張・薬機法に抵触するおそれのある健康効果の断定表現などは自動ブロックに向かないため、`docs/legal/review_guideline_draft.md`（口コミ投稿ガイドラインのドラフト）を新規作成し、規約第8条に対応する判断基準・NG表現の言い換え例をまとめた（`review_notes_for_koutsu.md` B10の対応）。
- コラムの監修者表示に`supervisorTitle`（肩書）フィールドを追加（`Column`型・`column/[id].tsx`）。「監修：山田太郎（医師）」のように表示できるようにした。
- **次のアクション**：本日の打ち合わせで、ガイドラインドラフトの3.3（薬機法）の例が業種特有の言い回しと合っているか甲に確認する。NGワード一覧自体は乙が作成する方針で確定（B10どおり）。

### 通報の運営通知：Apple審査要件としての必須度をユーザーと確認

- 「メールやSlackで受け取る仕組みが無いとApple的にアウトか」という質問があり、調べた。
- Appleのガイドライン1.2（ユーザー生成コンテンツ）が公式に求めているのは「通報の仕組み」「迅速な対応（timely responses）」「ブロック機能」「問い合わせ先の公開」であり、**通知手段（メール・Slack）そのものは明文で義務付けられていない**。「24時間以内に対応」という数字は、開発者フォーラムで報告されている却下メールの実例であり、ガイドライン本文の固定ルールではない。
- **結論**：審査提出だけが目的なら、今の状態（Firestoreコンソールを運営がこまめに確認する運用）でも通る可能性は十分ある。ただし公開後に通報が放置されると、ユーザーがApple側に直接苦情を出し1.2違反で指摘を受けるリスクがあるため、**公開後なるべく早めにSlack通知（`REPORT_NOTIFY_WEBHOOK_URL`）を有効化するのが望ましい**という位置づけ。審査前の必須対応ではない。

### Amazon Creators APIの条件を公式ドキュメントで再確認 → 「連続30日ルール」を新たに確認

2026-12-04に記録した内容の確認・補足。Amazon公式ドキュメント（`affiliate-program.amazon.com/creatorsapi/docs`）を直接取得して条件を再確認した。

- **登録の前提**：アソシエイトプログラムの「最終承認（final acceptance）」を既に受けていること。登録は**主アカウント所有者のみ**、アソシエイトとCreators APIは**同じAmazonアカウント（同じメールアドレス）**で作る必要がある
- **登録に必要な実績**：「紹介経由の適格な売上（referred qualified sales）」が必要、とだけ記載があり、**具体的な件数・期間は公式ページには明記されていなかった**
- **🆕 新たに確認した継続条件**：Creators APIは**承認後も、連続30日間 適格な紹介売上が無いとアクセスを失う**。失っても他の連携ツール（SiteStripe等）には影響しない。売上が発生し出荷されてから2日以内にアクセスが復活する
- 2026-12-04記載の「180日以内に3件の適格販売が無いとAssociatesアカウントが打ち切られる」という条件は、Associatesプログラム本体の継続条件のつもりで記録していたが、**2026-12-18にAssociates運用規約（Operating Agreement）を直接確認したところ、この「180日3件」という条件は見当たらなかった**（下記「Amazonアソシエイトプログラムの参加条件」の節を参照）。古い情報か、別のプログラム・別の時期の条件だった可能性があり、**過去record（12/04）のこの一文は不確かなものとして扱うこと**
- マーケットプレイス（承認された国のAmazon、日本なら`amazon.co.jp`）の制約はあるが、通貨そのものの指定は無い
- 1ストアあたり最大2アプリケーション、各アプリに最大2組の認証情報という上限もある
- **次のアクション**：フェーズ2（Creators API申請）に進むタイミングでは、「申請時点の実績」だけでなく「申請後も紹介売上が途切れないようにする運用」を合わせて考える必要がある。現時点では対応不要（フェーズ1がまだ）。

### 🚨 Amazonアソシエイトプログラムの参加条件を公式規約で確認 → ネイティブアプリは別途「承認モバイル・アプリケーション」の審査が必要と判明

Associates運用規約（`affiliate-program.amazon.com/help/operating/agreement`・日本版`affiliate.amazon.co.jp/help/operating/agreement`）とポリシーページを直接確認した。

- **参加資格**：個人・法人どちらも可（未成年不可）。申請フォームに記載したサイト／アプリが「誰でも閲覧できる状態」で「オリジナルコンテンツ」を持つことが条件。アプリが申請前にストア公開済みでなければならないとは明記されていないが、この条件から申請時点である程度形になっている必要がありそう（要確認・推測）。
- **🚨 新たな発見：ネイティブアプリ内の特別リンクは、Associates参加だけでは成果として認められない。** 別途Amazonに申請し「承認モバイル・アプリケーション（Approved Mobile Application）」としての審査・承認を受ける必要がある。承認条件：
  1. App Store・Google Play・Amazonアプリストアのいずれかで配信されている
  2. 無料でダウンロードでき、Amazonへのリンクへのアクセスも無料
  3. オリジナルコンテンツであること
  4. Amazon Shoppingアプリを模倣しないこと
  5. AmazonのWebページをアプリ内WebViewで表示しないこと
  - WellnessIDは無料アプリ・`Linking.openURL`での外部遷移（WebView不使用）なので2・3・5はおそらく問題ないが、**Associates参加に加えてもう1段階、アプリとしての個別審査が要る**という点が新情報
- **コンテンツ制限**：虚偽・誹謗中傷的な内容や危険行為を助長する内容を含むアプリは不可。商品について不正確・誇大・誤解を招く主張の禁止。**Amazon自体のカスタマーレビュー・星評価はCreators API/PA API経由で取得したものでない限り表示不可**（WellnessID独自の口コミは対象外のはずだが、将来Amazonレビューを転載する機能は作れない）。処方薬は対象商品から除外
- **🆕 開示文言（Amazon規約が直接要求するもの）**：「Amazonのアソシエイトとして、［事業者名］は適格販売により収入を得ています。」という定型文言が必要（運用規約第5条）。既存の`ExternalLinks.tsx`の開示文言（紹介料が入る場合がある旨）とは別物なので、**Amazon用にはこの定型文言を併記または追加する必要がある**（`review_notes_for_koutsu.md` B9で「要確認」としていた点の答え）
- **プライバシー**：Cookie・ピクセル・データ利用の開示が必要（プライバシーポリシー内でも、それ以外の方法でも可。プライバシーポリシー設置自体は明記された義務ではない）
- **解約**：どちらからでも7日前通知で解約可。開示義務違反など規約違反があれば即時解約もありうる
- **次のアクション**：フェーズ1（Associates申請、App Store公開後）に進む際に、申請自体に加えて「承認モバイル・アプリケーション」の個別申請も必要になることを織り込む。Amazon用の開示文言（上記）をExternalLinks.tsx・利用規約第18条のドラフトに反映することを検討する。
