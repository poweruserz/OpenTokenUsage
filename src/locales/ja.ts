import type { Messages } from "@/locales/en"

export { default as pluginErrors } from "./plugin-errors/ja-JP"

export const messages: Messages = {
  "banked.available": "{count} 回利用可能",
  "banked.expiresIn": "{count} 回分のリセットはあと {time} で期限切れ",
  "banked.unknownExpiry": "{count} 回分のリセット：有効期限不明",
  "banked.kind.session": "5時間リセット",
  "banked.kind.weekly": "週間リセット",
  "banked.kind.fable": "Fable リセット",
  "banked.kind.full": "フルリセット",
  "banked.kind.any": "リセット",
  "banked.fableNote": "5時間の制限と Fable の制限をリセットします。週間の制限には Fable が使った分だけが戻ります。",
  "banked.openUsage": "使用状況ページを開いてリセットを使う",
  "banked.linkFailed": "使用状況ページを開けませんでした。もう一度お試しください。",
  "banked.alertTitle": "{provider}：リセットの有効期限が近づいています",
  "banked.alertBody": "{count} 回分のリセットはあと {time} で期限切れになります。プロバイダーの使用状況ページを開いて利用してください。",
  "app.minimize": "トレイに最小化",
  "app.close": "閉じる",
  "app.pin": "常に手前に表示",
  "app.unpin": "手前に表示しない",
  "tray.showStats": "統計を表示",
  "tray.goToSettings": "設定",
  "tray.debugLevel": "ログ レベル",
  "tray.copyLogPath": "ログのパスをコピー",
  "tray.about": "OpenTokenUsage について",
  "tray.quit": "終了",

  "nav.home": "ホーム",
  "nav.help": "ヘルプ",
  "nav.settings": "設定",
  "settings.loadFailed": "設定を読み込めませんでした。",
  "nav.refreshUsage": "使用状況を更新",
  "nav.disablePlugin": "プラグインを無効にする",
  "nav.inspect": "要素の検査",

  "footer.downloading": "更新をダウンロード中 {progress}%",
  "footer.downloadingIndeterminate": "更新をダウンロード中…",
  "footer.restartToUpdate": "再起動して更新",
  "footer.installing": "インストール中…",
  "footer.updatesSoon": "まもなく更新",
  "footer.updateFailed": "更新に失敗しました",
  "footer.updateCheckFailed": "更新を確認できませんでした",
  "footer.updateDownloadFailed": "更新をダウンロードできませんでした",
  "footer.updateInstallFailed": "更新をインストールできませんでした",
  "footer.refreshing": "更新中…",
  "footer.paused": "一時停止中",
  "footer.nextUpdate": "次の更新まで {time}",
  "footer.refreshNow": "今すぐ更新",

  "duration.dh": "{d}日{h}時間",
  "duration.hm": "{h}時間{m}分",
  "duration.ms": "{m}分{s}秒",
  "duration.m": "{m}分",
  "duration.s": "{s}秒",
  "duration.lt1m": "1分未満",

  "settings.autoRefresh.title": "自動更新",
  "settings.autoRefresh.desc": "使用状況を取得する間隔",
  "settings.autoRefresh.minutes": "{n}分",
  "settings.autoRefresh.smart": "スマート",
  "settings.autoRefresh.smartHint": "使用量が変化すると2分ごとに確認します。数回確認しても変化がなければ、アカウントごとに確認間隔を5分、10分、15分に延ばします。",
  "settings.autoRefresh.hour": "1時間",
  "settings.usageMode.title": "使用量の表示",
  "settings.usageMode.desc": "残量または使用量を表示",
  "settings.usageMode.left": "残り",
  "settings.usageMode.used": "使用済み",
  "settings.usageMode.workdays": "週間ペースを平日で計算",
  "settings.usageMode.workdaysHint": "月曜から金曜だけを数えるので、静かな週末が余裕のように見えません。",
  "settings.currency.title": "通貨",
  "settings.currency.desc": "入力したレートで費用を別の通貨で表示します",
  "settings.currency.rate": "1 USD あたりの {code}",
  "settings.currency.hint": "レートはオンラインで取得されません。ときどき更新してください。プロバイダーの請求は米ドルです。",
  "settings.resetTimers.title": "リセット タイマー",
  "settings.resetTimers.desc": "カウントダウンまたは時刻",
  "settings.resetTimers.relative": "相対",
  "settings.resetTimers.absolute": "絶対",
  "settings.resetTimers.todayAt": "今日 {time}",
  "settings.timeFormat.title": "時刻の形式",
  "settings.timeFormat.desc": "12時間制または24時間制",
  "settings.timeFormat.auto": "自動",
  "settings.timeFormat.12h": "12時間制",
  "settings.timeFormat.24h": "24時間制",
  "settings.tray.clock": "時計の横にアプリのアイコンを表示",
  "settings.tray.clockHint": "オフにすると、アイコンは非表示のアイコンのメニューに残ります。",
  "settings.tray.clockError": "Windows の通知領域の設定にアクセスできませんでした。",
  "settings.tray.title": "トレイ アイコン",
  "settings.tray.desc": "タスクバーの時計の横に表示する内容",
  "settings.tray.icon": "アイコン",
  "settings.tray.percent": "パーセント",
  "settings.tray.bars": "バー",
  "settings.tray.numbers": "プロバイダーごとの数値",
  "settings.tray.logos": "プロバイダーごとのロゴ",
  "settings.tray.logoColors": "カラーのロゴ",
  "settings.strip.title": "タスク バー表示（試験的）",
  "settings.strip.desc": "タスクバーにプロバイダーのロゴとセッション・週間の使用状況を表示します。",

  "settings.widgets.title": "デスクトップ ウィジェット",

  "settings.widgets.desc": "プロバイダーのロゴとセッション・週間の使用量を、デスクトップの好きな場所に表示します。",

  "settings.stripLook.title": "タスク バー表示とウィジェットの外観",

  "settings.stripLook.desc": "タスク バー表示とウィジェットで共通のプロバイダー、フォント、色です。",

  "settings.categories": "設定のカテゴリ",


  "settings.cards.sessionsOnOverview": "概要にも表示（オフの場合はカードの詳細ページのみ）",


  "settings.newBadge": "新機能",


  "settings.plugins.signedOut": "サインアウト中",


  "settings.claudeCode.desktopLogin": "Claude アプリのサインインを使う",


  "settings.claudeCode.desktopLoginHint": "Claude Code にサインインしていないとき、Claude カードは Claude アプリのサインインで使用量を読み取ります。読み取るだけで、更新はしません。",


  "settings.configBroken": "保存されませんでした: {path} が正しい JSON ではありません。ファイルを修正するか削除してから、もう一度保存してください。",


  "settings.strip.desktopEdgeSide": "端",


  "settings.strip.desktopEdgeRight": "右",


  "settings.strip.desktopEdgeLeft": "左",


  "settings.strip.desktopEdgeTop": "上",


  "settings.strip.desktopPinned": "画面端のレールを開いたままにする（ピンのボタンでも切り替え）",


  "settings.strip.onlyWhileRunning": "AI ツールの実行中だけ表示",


  "settings.strip.onlyWhileRunningHint": "この表示のプロバイダーのアプリや CLI（Claude Code、Codex など）がどれも動いていない間は隠れます。",


  "settings.strip.desktopSlide": "画面端のレールをなめらかにスライドして表示する",


  "settings.strip.desktopSlideMs": "スライドの長さ",


  "settings.strip.desktopGradient": "画面端のレールをやわらかいグラデーションにする",


  "whatsNew.title": "新機能",


  "whatsNew.close": "閉じる",


  "whatsNew.video": "このバージョンの新機能を紹介する短い動画",


  "settings.whatsNew.title": "新機能",


  "settings.whatsNew.label": "アップデート後に新機能を表示",


  "settings.whatsNew.hint": "アップデート後に初めてパネルを開いたときに 1 回だけ、リリース ノートと、アップデートに含まれていれば短い動画を表示します。動画はウィンドウを閉じると削除されます。",


  "rate.perMinute": "{tokens}/分",


  "settings.strip.tokenRate": "1 分あたりのライブ トークン数 (Claude、Codex)。トレイのヒントにも表示",
  "settings.strip.showResetTime": "各パーセントの横にリセットまでの時間を表示",


  "settings.strip.desktopEdge": "画面の端",


  "settings.strip.desktopEdgeHint": "画面の端（右・左・上）に寄せて置き、ほとんど隠れます。ポインターを合わせるとスライドして出てきます。",


  "settings.cards.tokscale": "tokscale でさらに約 30 のツール (Gemini CLI、Copilot、Kiro など)",


  "settings.cards.tokscaleHint": "オープンソースの tokscale を bunx か npx で実行します (bun か Node.js が必要)。tokscale 本体と価格表がダウンロードされます。これらのツールのローカル ログを読むのは最大で 30 分に 1 回です。",


  "settings.balances.title": "カスタム残高",


  "settings.balances.desc": "New API、One API、Sub2API、または独自のエンドポイント: 残高を Custom balances カードに表示",


  "settings.balances.name": "名前",


  "settings.balances.preset": "種類",


  "settings.balances.custom": "カスタム エンドポイント",


  "settings.balances.url": "アドレス",


  "settings.balances.env": "キーを入れた環境変数 (OTU_…)",


  "settings.balances.userId": "ユーザー ID",


  "settings.balances.path": "パス",


  "settings.balances.remaining": "残高の場所",


  "settings.balances.used": "使用量の場所",


  "settings.balances.total": "合計の場所",


  "settings.balances.divisor": "割る数",


  "settings.balances.currency": "通貨",


  "settings.balances.auth": "キーのヘッダー",


  "settings.balances.remove": "削除",


  "settings.balances.add": "残高を追加",


  "settings.balances.save": "保存",


  "settings.balances.saved": "保存しました。表示するには Custom balances カードをオンにしてください。",


  "settings.balances.invalid": "保存されませんでした: アドレス、変数名 (OTU_ で始まり、続けて A–Z、0–9、_)、パスを確認してください。",


  "settings.balances.hint": "キー自体は保存されません。キーを環境変数に入れ、その名前を入力してください。パスは応答内の場所を示します (例: data.balance)。",


  "year.title": "1 年間の利用",


  "year.streak": "{days} 日連続",


  "year.summary": "最長連続 {longest} 日 · 利用日数 {active} 日 · {tokens} トークン",


  "year.cell": "{date}: {tokens} トークン",


  "settings.cards.yearHeatmap": "Claude と Codex の詳細ページに 1 年分の日別利用と連続記録",


  "settings.cards.keepUsage": "ログが削除された利用も残す",


  "settings.cards.keepUsageHint": "Claude Code は既定で 30 日後にログを削除します。各日のトークンはアプリのデータフォルダーに残り、年間表示とエクスポートで引き続き数えます。",


  "settings.export.title": "利用のエクスポート",


  "settings.export.desc": "日別トークンと最新の上限を CSV と JSON でダウンロードフォルダーへ",


  "settings.export.now": "今すぐエクスポート",


  "settings.export.done": "保存しました: {path}",


  "settings.export.failed": "エクスポートを書き込めませんでした。",


  "settings.export.daily": "1 日 1 回書き直す",


  "card.sessions.cache": "キャッシュ {time}",


  "card.sessions.cacheHint": "このセッションのプロンプトキャッシュの残り時間です。切れると次のプロンプトでコンテキスト全体を送り直し、上限をより多く使います。",


  "settings.cards.cacheTimer": "Claude セッションのプロンプトキャッシュの残り時間",


  "settings.cards.contextFill": "各セッションのコンテキストの使用率",


  "spend.planMultiple": "{name}: プランの {times} 倍",


  "spend.planMultipleHint": "API 価格での 30 日分（{cost}）はプラン月額（{price}）の {times} 倍です。",


  "settings.plans.title": "サブスクリプション",


  "settings.plans.desc": "各プランの月額。API 価格での利用額と比べるために使います",


  "settings.plans.multiple": "利用額の概要に、各プランの利用を料金の何倍かで表示",


  "settings.plans.price": "{name}: 月額",


  "settings.claudeCode.retention": "Claude Code のログの保存期間",


  "settings.claudeCode.retentionDays": "{days} 日",


  "settings.claudeCode.retentionHint": "Claude Code は起動時に古い記録を削除します。時間帯グリッド、プロジェクト、利用額はこの記録から読みます。",


  "settings.alerts.refills": "上限がリセット前に回復したとき（リセットクレジットや一部回復）",


  "settings.alerts.refillPoints": "回復量の下限",


  "settings.alerts.points": "{points} ポイント",


  "settings.strip.followDetail": "詳細表示：各上限とリセットまでの時間",


  "settings.strip.activityDots": "エージェントの作業中（緑）や応答待ち（黄）にロゴへ点を表示",


  "settings.strip.desktopClickThroughKey": "クリックやドラッグのときに押し続けるキー",


  "settings.cards.title": "カード上",


  "settings.cards.desc": "概要で上限以外に表示するもの",


  "settings.cards.liveSessions": "Claude Code と Codex のカードに実行中のセッション",


  "settings.cards.spend": "カードの下に利用額の概要",


  "settings.cards.spendTools": "これらのツール自身の記録も数える",


  "alert.refill.title": "{provider}: {label} が早めに回復しました",


  "alert.refill.body": "{percent}% が再び使えます。",


  "settings.strip.followActive": "使用中のアプリに合わせる",


  "settings.strip.followActiveHint": "使っているウィンドウの AI ツールを先頭に表示します。",


  "settings.strip.desktopClickThrough": "クリックを背後のウィンドウに通す",


  "spend.title": "支出",


  "spend.today": "今日",


  "spend.yesterday": "昨日",


  "spend.month": "30 日間",


  "spend.cost": "コスト",


  "spend.tokens": "トークン",


  "spend.models": "モデル（過去 30 日間、トークン順）",


  "settings.strip.desktopCycle": "順番に",


  "settings.strip.desktopCycleHint": "各プロバイダーを 8 秒ずつ表示する 1 つのウィジェット",


  "settings.theme.christmas": "クリスマス",


  "settings.theme.glass": "ガラス",


  "settings.theme.glassHint": "パネルの背後のデスクトップをぼかします (Windows 11)",


  "label.Installed models": "インストール済みモデル",


  "label.Loaded now": "現在ロード中",


  "label.Vouchers": "バウチャー",


  "label.Cash": "現金",


  "label.Requests today": "今日のリクエスト",


  "label.Requests this month": "今月のリクエスト",


  "label.Models": "モデル",


  "label.Token Plan usage": "Token Plan の使用量",


  "card.customize": "行をカスタマイズ",


  "card.customizeHint": "行をドラッグして並べ替え、不要な行は非表示にできます。Ctrl+Z で元に戻し、Esc で閉じます。",


  "card.customizeMove": "{row} を移動",


  "card.customizeShow": "{row} を表示",


  "card.customizeHide": "{row} を非表示",


  "card.customizeReset": "既定に戻す",


  "card.customizeDone": "完了",


  "weekDays.capacity": "今週のモデルの使い方だと、上限全体は約 {tokens} トークン、API 料金で {cost} 相当です。",


  "weekDays.capacityTokens": "今週のモデルの使い方だと、上限全体は約 {tokens} トークンです。",


  "card.copyImage": "画像としてコピー",


  "card.imageCopied": "クリップボードにコピーしました",


  "card.imageCopyFailed": "画像をコピーできませんでした",


  "settings.privacy.title": "プライバシー",


  "settings.privacy.hideWhenSharing": "画面共有中は非表示にする",


  "settings.privacy.hideWhenSharingHint": "パネルとデスクトップ ウィジェットは、画面共有、録画、スクリーンショットに一切写りません (ご自身には表示されます)。Windows は画面共有をアプリに知らせないため、通知領域の数値とタスク バー表示は、プレゼンテーション中またはこの PC がリモート操作されている間だけ非表示になります。",


  "settings.backup.reset": "すべての設定をリセット",


  "settings.backup.resetHint": "すべての設定が既定値に戻ります。プロバイダー、アカウント、プロジェクトの予算はそのまま残ります。アプリが再起動します。",


  "settings.backup.resetConfirm": "リセットして再起動",


  "settings.backup.resetCancel": "キャンセル",


  "settings.backup.resetError": "設定をリセットできませんでした。",


  "settings.proxy.title": "プロキシ",


  "settings.proxy.desc": "プロバイダー、ステータス ページ、更新のリクエストをプロキシ サーバー経由で送信します。",


  "settings.proxy.enable": "プロキシを使用する",


  "settings.proxy.url": "プロキシのアドレス",


  "settings.proxy.save": "保存",


  "settings.proxy.saved": "保存しました。次のリクエストから適用されます。",


  "settings.proxy.invalid": "プロキシのアドレスではありません。ホストを含む http://、https://、socks5:// または socks5h:// を使用してください (例: http://127.0.0.1:8080)。",


  "settings.proxy.error": "プロキシを保存できませんでした。",


  "card.showUsed": "使用量を表示",


  "card.showLeft": "残量を表示",

  "settings.category.usage": "使用量",

  "settings.category.taskbar": "タスク バーとデスクトップ",

  "settings.category.appearance": "外観",

  "settings.category.app": "アプリ",
  "settings.strip.position": "位置",
  "settings.strip.positionLeft": "左",
  "settings.strip.positionRight": "右",

  "settings.strip.positionCenter": "中央",
  "settings.strip.offset": "余白 (px)",
  "settings.strip.positionHint": "右は通知領域の隣に表示します。もう一方は Windows のアイコン配置に合わせます。アイコンが中央揃えなら左端、左揃えならタスク バーの中央です。スタート、アプリ、ウィジェットには重なりません。余白は画面の拡大率に合わせて調整されます。",
  "settings.strip.enable": "タスク バーに表示",
  "settings.strip.enableHint": "Windows には公式の表示場所がないため、更新で位置がずれたり非表示になったりすることがあります。オンの間は通知領域にアプリのアイコンだけが表示され、別のアイコン スタイルを選ぶとこの表示はオフになります。",
  "settings.strip.preview": "プレビュー",
  "settings.strip.providers": "プロバイダー（最大 {max} 件）",
  "settings.strip.providersHint": "チェックで表示、ドラッグで並べ替え。この順序はこの表示専用です。",
  "settings.strip.monitors": "表示先",
  "settings.strip.monitorsPrimary": "メインのタスク バー",
  "settings.strip.monitorsAll": "すべてのタスク バー",
  "settings.strip.monitorsPick": "モニターを選択",
  "settings.strip.monitorMain": "{name}（メイン）",
  "settings.strip.monitorDisconnected": "{name}（未接続）",
  "settings.strip.monitorNoTaskbar": "{name}（タスク バーなし）",
  "settings.strip.monitorsHint": "表示はタスク バーのあるモニターにだけ出ます。Windows のタスク バー設定で、すべてのディスプレイにタスク バーを表示する設定をオンにしてください。",
  "settings.accounts.title": "追加のアカウント",
  "settings.accounts.desc": "仕事用と個人用など、2 つ目の Claude や Codex のログインをそれぞれ別のカードで確認できます。",
  "settings.accounts.provider": "プロバイダー",
  "settings.accounts.label": "アカウント名",
  "settings.accounts.labelPlaceholder": "仕事、個人…",
  "settings.accounts.add": "追加してサインイン",
  "settings.accounts.signIn": "サインイン",
  "settings.accounts.copyPath": "フォルダーのパスをコピー",
  "settings.accounts.remove": "削除",
  "settings.accounts.confirmRemove": "もう一度クリックで削除",
  "settings.accounts.addFailed": "アカウントを追加できませんでした。",
  "settings.accounts.hint": "追加するとターミナルが開き、一度だけサインインします。ログインはそのアカウント専用のフォルダーに保存されるため、普段のログインには影響しません。ターミナルでもこのアカウントを使うには、CLAUDE_CONFIG_DIR または CODEX_HOME をそのフォルダーに設定してください。",
  "settings.claudeCode.title": "Claude Code のステータスライン",
  "settings.claudeCode.desc": "Claude Code が自身の 5 時間・週間の使用量をアプリに渡すので、Claude カードが Anthropic に問い合わせる回数が大幅に減り、レート制限にかかりにくくなります。",
  "settings.claudeCode.label": "Claude Code のステータスラインを使う",
  "settings.claudeCode.hint": "Claude の settings.json に、Windows に付属の curl で使用量をアプリへ送るコマンドを追加します。オフにすると削除されます。独自のステータスラインはこれまでどおり動きます。ない場合、Claude Code のステータスラインは空のままです。",
  "settings.claudeCode.other": "Claude Code ではすでに独自のステータスラインが動いています。そこに追加するには Git for Windows が必要なため、この設定はオフのままです。",
  "settings.claudeCode.unreadable": "Claude の settings.json を JSON として読み取れなかったため、変更していません。",
  "settings.strip.lineMode": "{name} に表示する値",
  "settings.strip.dailyBudget": "1日の予算",
  "settings.strip.everyDay": "毎日",
  "settings.strip.weekdays": "月曜から金曜",
  "settings.strip.customDays": "カスタム",
  "settings.strip.invalidShares": "保存するには、合計が100%になる整数を入力してください。",
  "settings.strip.sessionDaily": "セッション + 今日",
  "settings.strip.showLineLabels": "ラベルを表示 (H, W, T)",
  "settings.strip.lineBoth": "両方",
  "settings.strip.colorMode": "使用量で色分け",
  "settings.strip.colorHeat": "ヒート（黄 → 橙 → 赤）",
  "settings.strip.colorTraffic": "信号（緑 → 黄 → 赤）",
  "settings.strip.colorCool": "クール（青 → 紫 → 赤）",
  "settings.strip.colorMono": "シンプル（上限間近のみ赤）",

  "settings.strip.colorPace": "ペースで",
  "settings.strip.colorThresholds": "カスタムのしきい値",
  "settings.strip.colorOff": "オフ",
  "settings.strip.drag": "{name} をドラッグ",
  "settings.strip.font": "フォント",
  "settings.strip.size": "サイズ",
  "settings.strip.bold": "太字",
  "settings.strip.showPercentSign": "% 記号を表示",
  "settings.strip.customTextColor": "文字色を指定",
  "settings.strip.warnAt": "警告のしきい値",
  "settings.strip.criticalAt": "危険のしきい値",
  "settings.strip.usageColorsHint": "上限のうち使用済みの割合に基づきます。",
  "settings.strip.reset": "見た目をリセット",
  "settings.strip.desktop": "デスクトップに表示",
  "settings.strip.desktopHint": "好きな場所にドラッグできるウィジェットです。クリックするとパネルが開き、ポインターを合わせると上限がリセットされる時刻が表示されます。値が増えると点滅し、その後 1 分間アクセント カラーで表示されます。全画面のアプリが前面にある間は非表示になります。下のプロバイダーと外観の設定はウィジェットにも適用されます。",
  "settings.strip.desktopLayout": "ウィジェット",
  "settings.strip.desktopRow": "横に並べる",

  "settings.strip.desktopColumn": "縦に並べる",
  "settings.strip.desktopSeparate": "個別",
  "settings.strip.desktopPlate": "背景の不透明度",
  "settings.strip.desktopLogo": "ロゴ",
  "settings.strip.desktopLogoBrand": "カラー",
  "settings.strip.desktopLogoWhite": "白",
  "settings.strip.desktopLogoBlack": "黒",
  "settings.strip.desktopOnTop": "常に手前に表示",
  "settings.strip.desktopSnap": "画面の端やほかのウィジェットに吸着",
  "settings.strip.desktopLocked": "位置を固定 (ポインターを合わせると透過)",

  "settings.strip.desktopBars": "数値の下にバー",
  "settings.tray.perProviderHint": "アイコンが ^ の中に入った場合は、タスク バーの設定でオンにすると時計の横に表示されます。",
  "settings.tray.openTaskbarSettings": "タスク バーの設定を開く",
  "settings.tray.provider": "プロバイダー",
  "settings.tray.metric": "指標",
  "settings.tray.color": "色",
  "settings.tray.colorTitle": "トレイのパーセント表示の文字色",
  "settings.tray.paceColor": "ペースで色分け",
  "settings.tray.paceColorHint": "緑: 余裕あり。黄: ペースどおり。赤: リセット前に使い切る見込み。",
  "settings.tray.auto": "自動",
  "settings.tray.tightest": "最も使用中",
  "settings.theme.title": "テーマ",
  "settings.theme.desc": "ダーク（完全な黒）、ライト、またはクリスマス",
  "settings.theme.light": "ライト",
  "settings.theme.dark": "ダーク",
  "settings.theme.darkHint": "完全な黒。OLED ディスプレイに最適",
  "settings.language.title": "言語",
  "settings.language.desc": "アプリの表示言語",
  "settings.language.system": "Windows の既定",
  "settings.language.loadFailed": "選択した言語を読み込めませんでした。",
  "settings.shortcut.title": "グローバル ショートカット",
  "settings.shortcut.desc": "どこからでもパネルを表示",
  "settings.shortcut.pressKeys": "キーを押してください…",
  "settings.shortcut.clickToSet": "クリックして設定",
  "settings.shortcut.record": "キーを押してショートカットを記録",
  "settings.shortcut.clear": "ショートカットをクリア",
  "settings.shortcut.win": "Win",
  "settings.shortcut.hint": "記録中に Esc キーを押すとクリアされます。",
  "settings.startOnLogin.title": "スタートアップ",
  "settings.startOnLogin.desc": "Windows へのサインイン時に OpenTokenUsage を開く",
  "settings.startOnLogin.label": "サインイン時に起動",
  "settings.backup.title": "設定のバックアップ",
  "settings.backup.desc": "設定を別のコンピューターに移します。サインイン情報とアカウントは含まれません。",
  "settings.backup.export": "エクスポート",
  "settings.backup.import": "インポートして再起動",
  "settings.backup.saved": "{path} に保存しました",
  "settings.backup.exportError": "バックアップを保存できませんでした。",
  "settings.backup.importError": "ファイルを読み込めませんでした。",
  "settings.backup.notBackup": "OpenTokenUsage の設定バックアップではありません。",
  "settings.alerts.title": "通知",
  "settings.alerts.desc": "使用量のしきい値、利用ペース、上限のリセット、および有効期限まで7日または24時間の保存済みリセット",
  "settings.alerts.label": "使用状況の通知",
  "settings.panel.title": "パネル",
  "settings.panel.desc": "パネルを開く位置。タイトル バーのピンで、ほかのウィンドウより手前に表示し続けます。",
  "settings.panel.remember": "位置を記憶する",
  "settings.panel.rememberHint": "タイトル バーをドラッグしてパネルを移動すると、次回からタスク バーの上ではなく同じ場所に開きます。",
  "settings.panel.navSide": "プロバイダー バー",
  "settings.panel.navLeft": "左",
  "settings.panel.navRight": "右",
  "settings.alerts.levels": "通知する使用量",
  "settings.alerts.ticksHint": "各レベルはバーに目盛りで表示されます。",
  "settings.alerts.perProvider": "プロバイダーごと",
  "settings.alerts.sameAsAll": "すべてのプロバイダーと同じ",
  "settings.alerts.spikes": "セッションのトークン消費が普段よりずっと速いとき（多くはエージェントのループ）",
  "settings.alerts.none": "なし",
  "settings.alerts.sound": "サウンド",
  "settings.alerts.play": "再生",
  "settings.alerts.chooseFile": "自分のサウンドを使う…",
  "settings.alerts.fileHint": "MP3、WAV、OGG、M4A に対応。長いサウンドは {seconds} 秒で切り取られます。",
  "settings.alerts.fileError": "このファイルは再生できません。MP3 または WAV ファイルをお試しください。",
  "settings.alerts.fileTooLarge": "このファイルは {mb} MB を超えています。もっと短いサウンドを選んでください。",
  "sound.windows": "Windows の既定",
  "sound.chime": "チャイム",
  "sound.glass": "グラス",
  "sound.steel": "スチールドラム",
  "sound.pizzicato": "ピチカート",
  "sound.retro": "レトロ",
  "sound.two-tone": "2 音",
  "sound.three-tone": "3 音",
  "sound.rise": "上昇",
  "sound.none": "なし",
  "sound.custom": "自分のサウンド: {name}",
  "settings.plugins.title": "プロバイダー",
  "settings.plugins.desc": "チェックでプロバイダーを有効化、ドラッグで並べ替え。目のアイコンで、時計の横にある通知領域アイコンへの表示/非表示を切り替えます。",
  "settings.plugins.inTray": "通知領域のアイコンに表示中。クリックで非表示（サイドメニューには残ります）。",
  "settings.plugins.notInTray": "通知領域のアイコンに非表示。クリックで表示します。",

  "overview.noProviders": "有効なプロバイダーがありません",
  "tools.find": "ツールを検索",
  "tools.searching": "AI ツールを検索しています…",
  "tools.found": "有効にしました: {names}",
  "tools.noneFound": "新しいツールは見つかりませんでした。先にツールのアプリまたは CLI でサインインしてから、もう一度検索してください。",
  "status.minor": "サービスの低下",
  "status.major": "部分的な障害",
  "status.critical": "重大な障害",
  "status.maintenance": "メンテナンス",
  "status.open": "状態ページを開く",

  "card.retry": "再試行",
  "error.runInTerminal": "ターミナルで {cmd} を実行",
  "error.envSteps": "「API キー」からキーをコピーし、環境変数を開いて {name} という名前のユーザー環境変数を作成し、キーを貼り付けてください。次回の更新で読み込まれます。",
  "error.openEnvEditor": "環境変数を開く",
  "card.updated": "更新: {time}",
  "card.justNow": "たった今",
  "card.minutesAgo": "{n}分前",
  "card.hoursAgo": "{n}時間前",
  "card.daysAgo": "{n}日前",
  "card.availableIn": "{time}後に利用可能",
  "card.limitReached": "上限に達しました",
  "card.valueLeft": "残り {value}",
  "card.percentCap": "上限 {value}%",
  "card.amountLimit": "上限 {value}",
  "card.sessions.title": "実行中のセッション",
  "card.sessions.busy": "作業中",
  "card.sessions.shell": "コマンド実行中",
  "card.sessions.idle": "待機中",
  "card.sessions.waiting": "入力待ち",
  "card.sessions.context": "コンテキスト {percent}%",
  "card.sessions.compactSoon": "まもなく圧縮",
  "detail.cost": "コスト",
  "detail.models": "モデル",
  "heatmap.title": "時間帯別の使用量（過去 4 週間）",
  "weekDays.title": "週間上限の日別内訳",
  "weekDays.day": "{day}: 週間上限の約 {percent}",
  "weekDays.note": "これまでに使った週間上限の {percent} を、各日のトークンの金額で配分した値です（ローカルのログから）。",
  "weekDays.loadFailed": "日別の使用量を読み取れませんでした。数分後にもう一度試します。",
  "heatmap.peak": "最も多い時間帯: {day} {hour}",
  "heatmap.cell": "{day} {hour}: {tokens} トークン",
  "heatmap.dayTotal": "{day}（4 週間の合計）: {tokens} トークン",
  "heatmap.unreadable": "読み取れなかったログファイル: {count}",
  "projects.title": "プロジェクト",
  "projects.thisMonth": "今月",
  "projects.lastMonth": "先月",
  "projects.weeklyLimit": "週間上限",
  "projects.total": "合計",
  "projects.tokens": "{tokens} トークン",
  "projects.noBranch": "ブランチなし",
  "projects.unknown": "不明なフォルダー",
  "projects.more": "さらに {count} 件を表示",
  "projects.less": "表示を減らす",
  "projects.empty": "この月の使用はありません。",
  "projects.emptyWeek": "この週間上限の期間の使用はありません。",
  "projects.unattributed": "{cost} はどのプロジェクトにも結び付けられませんでした。",
  "projects.apiPrices": "API の定価で計算: この使用を API で使った場合の金額で、プランの請求額ではありません。",
  "projects.unpriced": "金額の表示には bun または Node.js（ccusage 用）が必要なため、トークン数を表示しています。",
  "projects.unpricedFailed": "ccusage が今月の金額を今は計算できなかったため、トークン数を表示しています。数分後にもう一度試します。",
  "projects.unpricedFailedWeek": "ccusage がこの週間上限の期間の金額を今は計算できなかったため、トークン数を表示しています。数分後にもう一度試します。",
  "projects.loadFailed": "プロジェクトを読み取れませんでした。数分後にもう一度試します。",
  "projects.forecast": "このペースだと月末に {cost}",
  "projects.budget": "月間予算",
  "projects.budgetSave": "保存",
  "projects.budgetRemove": "削除",
  "projects.budgetInvalid": "50 や 1,250.50 のように金額を入力してください。",
  "projects.budgetUsed": "予算の {percent} を使用（{budget} のうち {spent}）",
  "projects.export": "CSV に書き出す",
  "projects.saved": "{path} に保存しました",
  "projects.exportFailed": "ファイルを保存できませんでした。",
  "projects.alert.title": "{project} の予算（{provider}）",
  "projects.alert.body": "月間予算 {budget} の {percent} を使用しました（現在 {spent}）。",

  "pace.ahead": "余裕あり",
  "pace.onTrack": "ペースどおり",
  "pace.behind": "使い切る見込み",
  "pace.limitIn": "{time}後に上限到達",
  "pace.usedAtReset": "リセット時の使用率 {percent}%",
  "pace.leftAtReset": "リセット時の残り {percent}%",
  "pace.runsOutIn": "{time}後に使い切る見込み",
  "pace.short": "{value} 不足",
  "pace.deficit": "{value} 超過",
  "pace.markerHint": "線は均等なペースの目安です（期間の {percent}% が経過）",

  "reset.soon": "まもなくリセット",
  "reset.in": "{time}後にリセット",
  "reset.todayAt": "今日 {time} にリセット",
  "reset.tomorrowAt": "明日 {time} にリセット",
  "reset.onDateAt": "{date} {time} にリセット",
  "alert.threshold.title": "{provider}: {label} {percent}% 使用済み",
  "alert.threshold.left": "{provider}: {label} 残り {percent}%",
  "alert.reset.title": "{provider}: {label} がリセットされました",
  "alert.reset.body": "上限が再び利用できます。",
  "alert.pace.title": "{provider}: {label} が不足しそうです",
  "alert.pace.body": "このペースでは、リセット前の {time} 後に上限に達します。",
  "alert.spike.title": "{provider}: {folder} のトークン消費が急増しています",
  "alert.spike.body": "15 分間で {tokens} トークン、普段の {times} 倍です。エージェントがループしていませんか？",
  "alert.update.title": "OpenTokenUsage {version} の準備ができました",
  "alert.update.install": "今すぐ更新",
  "alert.update.learnMore": "詳細情報",
  "alert.signIn.title": "{provider}: 再度サインインしてください",
  "alert.signIn.body": "再度サインインするまで使用量は更新されません。",

  "sparkline.peak": "ピーク {value}",
  "sparkline.summary": "{label}: {days}日間、最新は {date} の {latest}、ピークは {peak}。",

  "about.viewChangelog": "変更履歴を表示",
  "about.windowsPort": "Windows 移植版",
  "about.source": "ソース コード",
  "support.buyMeACoffee": "コーヒーをおごる",
  "support.navLabel": "OpenTokenUsage を支援",
  "support.title": "開発のいつもの相棒",
  "support.body": "OpenTokenUsage は開発中の上限を見守り、アイデアの途中で上限に驚かされないようにします。新しいプロバイダーの追加、API 変更への対応、すべての翻訳を、ひとりの開発者が続けています。",
  "support.ask": "AI でつくったものが収入につながり始めたら、ずっとそばにいたこのアプリに少しだけ還元してください。コーヒー一杯が開発の時間を支え、アップデートを続ける力になります。",
  "support.later": "また今度",
  "support.starAsk": "または GitHub でスターを付けてください。無料で、ほかの人がこのアプリを見つける助けになります。",
  "star.title": "OpenTokenUsage を気に入っていただけましたか？",
  "star.body": "GitHub のスターは無料で、ほかの人がこのアプリを見つける助けになります。",
  "star.button": "GitHub でスターを付ける",
  "faq.title": "よくある質問",
  "faq.notDetected.q": "プロバイダーが検出されないと表示されます。どうすればよいですか？",
  "faq.notDetected.a": "OpenTokenUsage は、プロバイダー自身のアプリや CLI がこの PC に保存したサインイン情報を読み取ります。そちらでサインインするか、カードにボタンが表示されていればそれを使ってから（ターミナルでサインイン コマンドを実行します）、更新してください。",
  "faq.refresh.q": "使用量はどのくらいの頻度で更新されますか？",
  "faq.refresh.a": "{settings} → {autoRefresh} で設定します。{smart} は使用量が変わっている間は 2 分ごと（Claude は 10 分ごと）に確認し、変わらなければ 15 分まで間隔を広げます。右下のカウントダウンをクリックするとすぐに更新します。手動で更新したプロバイダーは、次の更新まで 5 分待ちます。",
  "faq.rateLimited.q": "Claude にレート制限と表示されるのはなぜですか？",
  "faq.rateLimited.a": "Anthropic が許可する使用量の読み取りは、サインインごとに 1 時間あたり約 30 回で、Claude Code や使用量を表示するほかのツールと共有されます。使い切ると Anthropic は最大 1 時間の待機を求め、アプリは再起動後もそれを守ります。問い合わせを減らすには、{settings} → {claudeCode} をオンにしてください。Claude Code が自身の使用量をアプリに渡します。",
  "faq.accounts.q": "2 つ目の Claude や Codex のアカウントも追跡できますか？",
  "faq.accounts.a": "はい。{settings} → {accounts} で、専用のサインインとカードを持つアカウントを追加できます。実行中の WSL ディストリビューション内の別のサインインは、「· WSL」で終わる専用のカードになります。",
  "faq.taskbar.q": "パネルを開かずに使用量を確認できますか？",
  "faq.taskbar.a": "はい。{settings} → {tray} では時計の横にプロバイダーごとの数値やロゴを表示でき、{strip} ではセッションと週の使用量をタスク バーに直接表示できます。{alerts} は選んだしきい値でお知らせします。",
  "faq.privacy.q": "データはこの PC の外に送られますか？",
  "faq.privacy.a": "テレメトリー、分析、アプリ独自のサーバーはありません。アプリは、この PC にあるサインインで利用中のプロバイダーと通信し、そのステータス ページと、更新のために GitHub にもアクセスします。設定とキャッシュされた使用量はこの PC に残ります。",
  "faq.update.q": "どうやって更新しますか？",
  "faq.update.a": "アプリは 15 分ごとに確認し、新しいバージョンを自動でダウンロードします。準備ができると通知が届き、左下に「{restart}」と表示されます。WinGet の場合: winget upgrade PowerUserZ.OpenTokenUsage",
  "faq.askOnGitHub": "答えが見つかりませんか？ GitHub で質問する",
  "changelog.title": "リリース ノート",
  "changelog.back": "戻る",
  "changelog.loading": "リリース情報を取得しています…",
  "changelog.failed": "リリース ノートを読み込めませんでした",
  "changelog.failedHint": "インターネット接続を確認するか、数分後にもう一度お試しください。",
  "changelog.tryAgain": "再試行",
  "changelog.releasedOn": "リリース日: {date}",
  "changelog.unpublished": "未公開のリリース",
  "changelog.olderVersions": "以前のバージョンをお探しですか?",
  "changelog.fullChangelog": "すべての変更履歴を表示",
  "changelog.noNotes": "v{version} のリリース ノートはありません",
  "changelog.noNotesHint": "プレリリースまたはローカル ビルドの可能性があります。",
  "changelog.viewAll": "GitHub ですべてのリリースを表示",

  "label.Session": "セッション",
  "label.Weekly": "週間",
  "label.Claude Weekly": "Claude 週間",
  "label.Argon Weekly": "Argon 週間",
  "label.Monthly": "月間",
  "label.Today": "今日",
  "label.Yesterday": "昨日",
  "label.Last 30 Days": "過去30日間",
  "label.Cache Hit Rate": "キャッシュヒット率",
  "label.Credits": "クレジット",
  "label.Balance": "残高",
  "label.Status": "状態",
  "label.API keys": "API キー",
  "label.Dashboard": "ダッシュボード",
  "label.Usage dashboard": "使用状況ダッシュボード",
  "label.Usage Trend": "使用量の推移",
  "label.Rate Limit Resets": "レート制限のリセット",
  "label.Extra usage spent": "追加使用額",
  "label.Reviews": "レビュー",
  "label.Requests": "リクエスト",
  "label.Total usage": "合計使用量",
  "label.Auto usage": "Auto 使用量",
  "label.API usage": "API 使用量",
  "label.On-demand": "オンデマンド",
}
