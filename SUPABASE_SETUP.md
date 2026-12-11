# Supabase 共有機能の設定

このサイトは静的なHTML/CSS/JavaScriptからSupabaseへ接続します。Node.jsサーバーや独自バックエンドは必要ありません。共有するのは切り抜き後の透過PNGだけです。撮影した元画像と名前・誕生日はアップロードしません。

## 1. Supabaseプロジェクトを作成

Supabaseで新しいプロジェクトを作成します。Project URLとpublishable keyを控えてください。Project URLは https://<project-ref>.supabase.co のようなホスト部分だけを使い、末尾に /rest/v1 は付けません。クライアントに置くのはpublishable key（旧anon key）のみです。secret keyやservice_role keyはHTMLやJavaScriptへ絶対に記載しません。

## 2. 匿名ログインを有効にする

AuthenticationのSign-in methodsでAnonymous sign-insを有効にします。投稿者のメールアドレスを集めずに、Storageへのアップロードをログイン済みユーザーとして制限するために使います。

## 3. バケット・テーブル・アクセス規則を作成

DashboardのSQL Editorで、プロジェクト内のsupabase/setup.sqlを実行します。このSQLはPublicのshared-cutoutsバケット（5 MB、PNGのみ）と、共有画像のパス・投稿者IDだけを保存するテーブルを作ります。誰でも一覧を読めますが、アップロード先は自分のユーザーフォルダーに制限します。すでに以前のSQLを実行していた場合も、この更新版を再実行してください。

Data APIの設定でpublicスキーマが公開対象に含まれていることも確認してください。

Public bucketの画像URLは誰でも閲覧できます。画像URLを知っている人は保存もできます。

## 4. ブラウザー用キーを設定

HTML_phone/js/supabase-share.jsを開き、PROJECT_URLとPUBLISHABLE_KEYを自分のプロジェクト値に置き換えます。ブラウザーへ配信するコードにはpublishable keyだけを置きます。RLSを無効にしたり、secret/service_role keyを使ったりしないでください。

## 5. HTTPSで公開してスマートフォンから確認

GitHub PagesなどHTTPSで配信できる場所へ公開し、スマートフォンからサイトを開きます。写真を撮影して保存すると、元画像と切り抜きPNGは端末のIndexedDBだけに保存されます。共有する場合は作品展示場から画像の詳細を開き、「共有する画像を選ぶ」を押して注意事項を確認し、「共有する」を押してください。この操作をしたときに選んだ切り抜きPNGだけがSupabaseへ送信されます。共有展示場は「顔が集まる街」画面の「みんなの街に行く」から開けます。別の端末からも公開画像を閲覧できます。

## 公開時の注意

- 公開バケットの画像はURLを知っている人が閲覧・保存できます。共有の前に画面に表示される注意事項を確認し、第三者の許可や個人を特定できる情報に注意してください。
- publishable keyは公開してもよいキーですが、アクセス範囲を決めるのはRLSポリシーです。アップロード先のユーザーフォルダー制限を外さないでください。
- 匿名ユーザーを大量に作る攻撃や不要な画像投稿を抑えるには、CAPTCHA/Turnstile、投稿頻度制限、容量監視を追加します。
- この試作UIには公開済み画像の削除機能はありません。不要な共有画像はSupabase DashboardのStorageとテーブルから管理してください。
