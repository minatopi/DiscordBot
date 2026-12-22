# ちゃんプロ日報
Vercel の Production に DISCORD_TOKEN、CRON_SECRET、OPENAI_API_KEY を設定します。CRON_SECRET は推測できないランダムな秘密文字列にします。AI モデルは既定で gpt-4.1-mini です。DISCORD_CHANNEL_ID と DISCORD_WEBHOOK_URL は使用しません。

Bot の参加先が1サーバーなら自動選択します。複数の場合は以前指定したチャンネル 1578927844996816920 が属するサーバーを照合します。明示的に固定する場合は両サービスの DISCORD_GUILD_ID に同じサーバーIDを設定します。

## 配信と分析
- Vercel Cron が毎日 UTC 11時（日本時間20時）に /api/daily を起動します。Hobby は20時台に実行されます。通常テキストのシステムチャンネルを優先し、使えない場合は全員に閲覧権限のある通常テキストチャンネルを表示順で選択します。Bot に閲覧、投稿、埋め込みリンクの権限が必要です。対象がなければ送信せず失敗します。
- 「レポート」または /report で依頼した場所に即時日報を送信します。/ranking は閲覧増加上位10件、/help は使い方です。
- @Bot 質問 で「AIを起動します」と返信し、結果を同じチャンネルに公開します。/ai は既定でサーバー管理権限が必要で、開始通知と結果は本人のみ表示されます。
- AI は依頼元の直前20件までの本文、質問、公開JSON3件をOpenAIに送ります。参加者への周知と利用料金に注意してください。他チャンネルの履歴は取得しません。

## Discord
Bot の Message Content Intent を有効化し、投稿先で閲覧、履歴の閲覧、送信、埋め込みリンクを許可します。通常投稿は Render の DiscordBot-notification で検知します。スラッシュコマンドは Guild Install に bot と applications.commands を設定し、Interactions Endpoint URL に https://discordbot-ruddy.vercel.app/api/interactions を保存します。署名付き PING で自動登録します。手動登録は POST /api/register に Authorization: Bearer <CRON_SECRET> を指定します。

npm ci と npm test でモックテストを実行できます。
