# E2E（Maestro）

`review-post.yaml`：悩み選択 → 比較 → 詳細 → 投稿（CLAUDE.md §10）。

初回起動（`clearState`）→ オンボーディングで悩み「肩・首が重い」を選択 → 新規登録（毎回ランダムなメール）
→ ホームから悩み別ランキング → PRODUCT で絞り込み → `prd-009`（高反発マットレス AIR）の詳細 → 口コミ投稿 → 詳細に自分の口コミが出ることを確認。

接続先は必ず Firebase Emulator（`demo-wellnessid`）。本番・wellnessidtest では実行しない。

## 準備（初回のみ）

```sh
# Maestro CLI（macOS / Linux / WSL）
curl -fsSL "https://get.maestro.mobile.dev" | bash
maestro --version
```

iOS シミュレータ（macOS + Xcode）または Android エミュレータが必要。Windows ネイティブでは iOS は不可。

## 実行

```sh
# 1. Emulator（別ターミナル）
npm run emu

# 2. seed（Emulator を空にして入れ直す）
npm run seed

# 3. アプリを Emulator 接続でビルド・起動（app/.env の値より環境変数が優先される）
cd app
EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true npx expo run:ios
# Android エミュレータの場合は Emulator のホストも指定する
EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2 npx expo run:android

# 4. テスト（リポジトリの wellness-app/ で）
cd ..
maestro test .maestro/review-post.yaml
```

## メモ

- `appId` は `net.stechco.wellness`（開発ビルド）。Expo Go では動かない
- 直前に `.env` の設定（wellnessidtest）で Metro を動かしていた場合は、`npx expo start --clear` でキャッシュを消してから起動する（`EXPO_PUBLIC_*` はビルド時に埋め込まれるため）
- 依存する seed：悩み `shoulder` の PRODUCT が `prd-009` / `prd-008` の2件であること（seed は乱数の種が固定）
- 登録ごとに新しいユーザーで投稿するので、seed を入れ直さずに繰り返し実行できる
- iOS で「強力なパスワード」の自動入力が出て止まる場合は、シミュレータの設定でパスワードの自動入力をオフにする
- testID：`concern-{id}` / `ranking-row-{itemId}` / `item-post-review` / `star-picker-{1-5}` / `review-text` / `signup-{nickname,email,password}`
