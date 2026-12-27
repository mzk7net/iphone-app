# このリポジトリについて
チャットの指示だけでiPhoneアプリを作るための土台。利用者はWindowsを使い、Macは持っていない。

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
