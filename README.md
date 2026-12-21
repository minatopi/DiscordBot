# ちゃんプロ日報
Vercel のみで毎朝 Discord に Embed を送信します。Render、OpenAI、分析コマンドは使いません。

1. Discord の送信先チャンネルの設定 → 連携サービス → ウェブフックで作成し、URL をコピーします。
2. Vercel のプロジェクト設定 → Environment Variables で Production に次の2つを登録します。
   - DISCORD_WEBHOOK_URL にコピーした URL
   - CRON_SECRET にランダムな秘密文字列（例として node -p "require('node:crypto').randomBytes(32).toString('hex')" で生成できます）
3. Production を再デプロイし、Cron Jobs に /api/daily があることを確認します。Run は実際に投稿します。

両方とも非公開にしてください。既存の DISCORD_TOKEN と DISCORD_CHANNEL_ID を使う場合は Webhook URL を省略できます。両方あれば Webhook が優先されます。

UTC 21時（日本時間翌朝6時）に実行予定です。Hobby では6時台の実行となり、分単位の時刻は保証されません。投稿の key で追加・掲載終了・閲覧数・いいね数を比較し、取得時点の logs.json から日本時間の当日分を表示します。比較期間は配信元の更新日時に依存します。

node test.mjs で外部送信せずに検証できます。
