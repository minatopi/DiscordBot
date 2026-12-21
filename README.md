# DiscordBot
Vercel に Other としてインポートし、Production に次の環境変数を設定して再デプロイする。

- DISCORD_TOKEN、DISCORD_CHANNEL_ID は Render と同じ Bot トークンと対象チャンネルID
- BOT_SECRET は Render と共有するランダムな秘密値
- CRON_SECRET は Vercel Cron 専用の別のランダムな秘密値
- OPENAI_API_KEY と任意の OPENAI_MODEL（既定 gpt-4.1-mini）

GET /api/daily は毎日 UTC 21時（日本時間翌朝6時）。Hobby では時間内に遅れる場合があるため分単位の精度には Pro 等を使用。key で投稿を照合し、取得時点の logs.json のうち日本時間当日分を表示。配信後のログや取得元で消えたログは含まない。

POST /api/analyze は Bearer BOT_SECRET と JSON の messageId を受け、指定チャンネルの依頼本文、直前20件の本文、公開JSON全3件を OpenAI に送信する。Render からアクセス可能な本番URLを使用する。
