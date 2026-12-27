# このリポジトリについて
VCR STORY参加者276人の配信予定と配信中の情報を見る、iPhone向けアプリ「配信スケジュール」。企画の終了後も同じ配信者を追い続ける。
利用者はチャットの指示だけで改修する。Windowsを使い、Macは持っていない。

## 予定データの流れ
- `data/streamers.json` が配信者の一覧。追加・削除はここだけを直す。`id` は変えない(お気に入りの保存に使う)。
- `.github/workflows/update.yml` が約20分ごとに `scripts/update.mjs` を動かし、結果を `data` ブランチの `schedule.json` に置く。アプリはそれを読む。アプリの再配信は不要。
- YouTubeの全チャンネル確認は約1時間ごと。1日の上限(10,000)に対して約7,000使うので、間隔を短くしない。
- APIキーはGitHubのSecretsだけに置く。アプリやログに出さない。
- リポジトリは公開(Public)が前提。非公開だとアプリがデータを読めず、GitHub Actionsの無料枠も足りなくなる。
- 画面の確認に使うサンプルデータは、リポジトリや配信に含めない。

## 配信とコード
- `main` へのpushでは検査だけが動く。Expo Goへの配信は既定で手動。利用者はiPhoneのExpo Goで開く。
- 利用者が「配信して」と言ったときだけ、コミットメッセージに `[publish]` を付けてpushする(変更がなければ `git commit --allow-empty`)。言われていなければ付けず、変更後に配信するかどうかを尋ねる。`[publish]` は説明文などにも書かない。
- リポジトリ変数 `AUTO_PUBLISH` が `true` なら毎回自動で配信される。切り替えは利用者が決める。
- Expo Goに含まれるネイティブモジュールだけを使う。それ以外が必要なら、先に利用者へ伝える(有料のApple Developer Programとビルドが必要になる)。
- `app.json` の `slug` を変えると別のExpoプロジェクトになる。同じアプリの改修では変えない。
- `runtimeVersion` は `sdkVersion` のままにする。Expo Goは自分と同じSDKの配信しか開けない。
- App StoreのExpo Goは最新SDKのみ対応。Expo Goが上がって開けなくなったら、プロジェクトのSDKを上げる。
- pushする前に `npm run check` を通す。
- 画面の文言は日本語。ライトとダークの両方に対応する。
- APIキーなどの秘密情報をコードに書かない。
