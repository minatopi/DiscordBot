# ちゃんプロ日報とDiscordコマンド
定時配信とスラッシュコマンドは Vercel、通常投稿の検知は Render が担当します。Production に次の環境変数を登録して再デプロイします。

- DISCORD_TOKEN は Discord Developer Portal の Bot トークン
- DISCORD_CHANNEL_ID は通知先兼 AI 利用チャンネルの ID
- CRON_SECRET は定時実行を保護するランダムな秘密文字列
- OPENAI_API_KEY は /ai を使う場合のみ。モデルは既定で gpt-4.1-mini（任意で OPENAI_MODEL を指定）

既存の DISCORD_WEBHOOK_URL があれば定時配信先として優先されます。Bot とチャンネル ID があれば追加不要です。日報だけなら従来の Webhook と CRON_SECRET のみでも動きます。

## 初回設定
1. Discord Developer Portal の Installation で Guild Install に bot と applications.commands を設定してサーバーに追加。対象チャンネルで閲覧・送信・埋め込みリンク・メッセージ履歴の閲覧を許可します。AI に会話を渡すには Bot の Message Content Intent を有効化します。
2. General Information の Interactions Endpoint URL に https://本番ドメイン/api/interactions を保存します。Discord からの署名付き PING で4コマンドを自動登録します。公開鍵は Bot 情報から取得します。Vercel のデプロイ保護で Discord からの POST を遮断しないようにします。
3. /help で確認します。登録失敗時やコマンド定義変更時は POST /api/register に Authorization: Bearer <CRON_SECRET> を付けて再登録できます。

## 使い方
- /report は実行チャンネルに最新の日報を投稿します。定時配信には影響しません。
- /ranking は両方の JSON に掲載された投稿の閲覧数増加上位10件を表示します。
- /ai question:閲覧が伸びた投稿の特徴は？ は指定チャンネルで利用できます。既定ではサーバー管理権限が必要です。質問と直前20件までの本文、公開JSON全3件をOpenAIに送信します。利用料が発生するため参加者に周知した専用チャンネルで使ってください。回答は実行者にだけ表示します。
- /help は操作案内です。

毎日 UTC 11時（日本時間20時）に /api/daily を実行します。Hobby では20時台の実行です。投稿の key で追加・掲載終了・閲覧数・いいね数を比較し、取得時点の logs.json から日本時間当日分を表示します。比較期間は配信元の更新日時に依存します。

検証は npm ci の後に npm test で行えます。外部への投稿は行いません。

## 通常メッセージ
[Render側](https://github.com/minatopi/DiscordBot-notification) に同じ DISCORD_TOKEN と DISCORD_CHANNEL_ID を設定し、Message Content Intent を有効化します。「レポート」の単独投稿で即時日報、「@Bot 質問」でAI分析を公開返信します。指定チャンネルで投稿できる全員がメンション分析を利用できます。質問と直前20件までの本文がOpenAIに送信され、利用料が発生します。本人のみへの回答には /ai を利用してください。

「レポート」単独の投稿は、Bot が読み取れるサーバー内の各チャンネルで利用できます。Render はメッセージIDと投稿先チャンネルIDを署名して /api/analyze へ送り、Vercel が公開データのみで元の投稿に返信します。履歴取得や AI 呼び出しは行いません。Render の source channel ID ログで実際の投稿先を確認できます。AI 分析は引き続き DISCORD_CHANNEL_ID のチャンネル限定です。
