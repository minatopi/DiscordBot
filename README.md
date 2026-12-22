# ちゃんプロ日報
Vercel の Production に DISCORD_TOKEN、CRON_SECRET、OPENAI_API_KEY を設定します。CRON_SECRET は推測できないランダムな秘密文字列にします。AI モデルは既定で gpt-4.1-mini です。DISCORD_CHANNEL_ID と DISCORD_WEBHOOK_URL は使用しません。

Bot の参加先が1サーバーなら自動選択します。複数の場合は以前指定したチャンネル 1578927844996816920 が属するサーバーを照合します。明示的に固定する場合は両サービスの DISCORD_GUILD_ID に同じサーバーIDを設定します。

## 配信と分析
- Vercel Cron が毎日 UTC 11時（日本時間20時）に /api/daily を起動します。Hobby は20時台に実行されます。通常テキストのシステムチャンネルを優先し、使えない場合は全員に閲覧権限のある通常テキストチャンネルを表示順で選択します。Bot に閲覧、投稿、埋め込みリンクの権限が必要です。対象がなければ送信せず失敗します。
- AI は依頼元の直前20件までの本文、質問、公開JSON3件をOpenAIに送ります。参加者への周知と利用料金に注意してください。他チャンネルの履歴は取得しません。

## Discord
Bot の Message Content Intent を有効化し、投稿先で閲覧、履歴の閲覧、送信、埋め込みリンクを許可します。通常投稿は Render の DiscordBot-notification で検知します。

npm ci と npm test でモックテストを実行できます。

対象サーバー内で「レポート」とだけ送ると即時日報を表示します。ほかの本文がある投稿はメンション不要で「AIを起動します」と返信し、質問と同じチャンネルの直前20件までの本文をOpenAIに送ります。雑談も課金対象です。回答は投稿元で公開されます。Bot、Webhook、システム通知、本文なしの添付は対象外です。スラッシュコマンドは廃止しました。

## Scratch 通知（Vercel）
外部監視から GET または POST で https://discordbot-ruddy.vercel.app/api/scratch/check を呼びます。Authorization ヘッダーに Bearer と半角スペースの後に既存の CRON_SECRET を指定してください。外部監視の設定に秘密値を安全に保存し、URLには含めません。自動チェックの Cron は追加していません。

Production の環境変数に fre_bull の SCRATCH_TOKEN を追加し、Vercel の Storage で Redis を接続して再デプロイします。REDIS_URL が自動追加された場合、Redis 用の追加設定は不要です。接続情報を含むため値は公開しないでください。REDIS_URL がない場合のみ、KV_REST_API_URL と KV_REST_API_TOKEN（または UPSTASH_REDIS_REST_URL と UPSTASH_REDIS_REST_TOKEN）を使用します。DISCORD_TOKEN と CRON_SECRET は日報と共通です。

初回は最新40件の通知IDを記録します。以後は取得した最新40件と保存済みの直近400件のIDを比較し、新着の件数と種類を日報と同じ送信先にまとめて通知します。コメント本文は保存・転送しません。アクセス間に40件を超える新着が届くと古い分は取得できません。202 は処理中、401 は認証エラー、503 は未設定、502 は外部サービスなどの失敗です。
