import type { Messages } from "@/locales/en"

export { default as pluginErrors } from "./plugin-errors/zh-CN"

export const messages: Messages = {
  "banked.available": "{count} 次可用",
  "banked.expiresIn": "{count} 次重置将在 {time} 后到期",
  "banked.unknownExpiry": "{count} 次重置：到期时间未知",
  "banked.kind.session": "5 小时重置",
  "banked.kind.weekly": "每周重置",
  "banked.kind.fable": "Fable 重置",
  "banked.kind.full": "完全重置",
  "banked.kind.any": "重置",
  "banked.fableNote": "重置 5 小时限额和 Fable 限额。每周限额只恢复 Fable 用掉的部分。",
  "banked.openUsage": "打开用量页面使用重置",
  "banked.linkFailed": "无法打开用量页面，请重试。",
  "banked.alertTitle": "{provider}：重置即将到期",
  "banked.alertBody": "{count} 次重置将在 {time} 后到期。请打开提供商的用量页面使用。",
  "app.minimize": "最小化到通知区域",
  "app.close": "关闭",
  "app.pin": "置顶",
  "app.unpin": "取消置顶",
  "tray.showStats": "显示统计",
  "tray.goToSettings": "设置",
  "tray.debugLevel": "日志级别",
  "tray.copyLogPath": "复制日志路径",
  "tray.about": "关于 OpenTokenUsage",
  "tray.quit": "退出",

  "nav.home": "主页",
  "nav.help": "帮助",
  "nav.settings": "设置",
  "settings.loadFailed": "无法加载设置。",
  "nav.refreshUsage": "刷新用量",
  "nav.disablePlugin": "禁用插件",
  "nav.inspect": "检查元素",

  "footer.downloading": "正在下载更新 {progress}%",
  "footer.downloadingIndeterminate": "正在下载更新…",
  "footer.restartToUpdate": "重启以更新",
  "footer.installing": "正在安装…",
  "footer.updatesSoon": "即将更新",
  "footer.updateFailed": "更新失败",
  "footer.updateCheckFailed": "无法检查更新",
  "footer.updateDownloadFailed": "无法下载更新",
  "footer.updateInstallFailed": "无法安装更新",
  "footer.refreshing": "正在刷新…",
  "footer.paused": "已暂停",
  "footer.nextUpdate": "下次刷新：{time}后",
  "footer.refreshNow": "立即刷新",

  "duration.dh": "{d}天{h}小时",
  "duration.hm": "{h}小时{m}分钟",
  "duration.ms": "{m}分钟{s}秒",
  "duration.m": "{m}分钟",
  "duration.s": "{s}秒",
  "duration.lt1m": "<1分钟",

  "settings.autoRefresh.title": "自动刷新",
  "settings.autoRefresh.desc": "获取用量的频率",
  "settings.autoRefresh.minutes": "{n}分钟",
  "settings.autoRefresh.smart": "智能",
  "settings.autoRefresh.smartHint": "用量变化后每2分钟检查一次。连续几次检查都没有变化后，每个账户的检查间隔逐步延长为5、10、15分钟。",
  "settings.autoRefresh.hour": "1小时",
  "settings.usageMode.title": "用量模式",
  "settings.usageMode.desc": "显示剩余量或已用量",
  "settings.usageMode.left": "剩余",
  "settings.usageMode.used": "已用",
  "settings.usageMode.workdays": "每周进度按工作日计算",
  "settings.usageMode.workdaysHint": "只计算周一到周五，安静的周末不会被当成多出来的余量。",
  "settings.currency.title": "货币",
  "settings.currency.desc": "按你输入的汇率以其他货币显示费用",
  "settings.currency.rate": "1 USD 兑 {code}",
  "settings.currency.hint": "汇率不会在线获取，请不时更新。提供商以美元计费。",
  "settings.resetTimers.title": "重置时间",
  "settings.resetTimers.desc": "倒计时或具体时间",
  "settings.resetTimers.relative": "相对",
  "settings.resetTimers.absolute": "绝对",
  "settings.resetTimers.todayAt": "今天 {time}",
  "settings.timeFormat.title": "时间格式",
  "settings.timeFormat.desc": "12小时制或24小时制",
  "settings.timeFormat.auto": "自动",
  "settings.timeFormat.12h": "12小时制",
  "settings.timeFormat.24h": "24小时制",
  "settings.tray.clock": "在时钟旁显示应用图标",
  "settings.tray.clockHint": "关闭后，图标将保留在隐藏图标菜单中。",
  "settings.tray.clockError": "无法访问 Windows 系统托盘设置。",
  "settings.tray.title": "通知区域图标",
  "settings.tray.desc": "任务栏时钟旁显示的内容",
  "settings.tray.icon": "图标",
  "settings.tray.percent": "百分比",
  "settings.tray.bars": "条形",
  "settings.tray.numbers": "每个提供商一个数字",
  "settings.tray.logos": "每个提供商一个徽标",
  "settings.tray.logoColors": "彩色徽标",
  "settings.strip.title": "任务栏显示（实验性）",
  "settings.strip.desc": "在任务栏上显示提供商标志及会话和每周用量。",

  "settings.widgets.title": "桌面小组件",

  "settings.widgets.desc": "在桌面任意位置显示提供商标志及会话和每周用量。",

  "settings.stripLook.title": "任务栏显示和小组件外观",

  "settings.stripLook.desc": "任务栏显示和小组件共用的提供商、字体和颜色。",

  "settings.categories": "设置类别",


  "settings.cards.sessionsOnOverview": "也在概览中显示（关闭后仅在卡片的详情页显示）",


  "settings.newBadge": "新",


  "settings.plugins.signedOut": "已退出登录",


  "settings.claudeCode.desktopLogin": "使用 Claude 应用的登录",


  "settings.claudeCode.desktopLoginHint": "Claude Code 未登录时，Claude 卡片会用 Claude 应用的登录读取用量。只读取，从不续期。",


  "settings.configBroken": "未保存：{path} 不是有效的 JSON。请修复或删除该文件后再保存。",


  "settings.strip.desktopEdgeSide": "边缘",


  "settings.strip.desktopEdgeRight": "右侧",


  "settings.strip.desktopEdgeLeft": "左侧",


  "settings.strip.desktopEdgeTop": "顶部",


  "settings.strip.desktopPinned": "保持屏幕边缘栏展开（也可用其固定按钮）",


  "settings.strip.onlyWhileRunning": "仅在 AI 工具运行时显示",


  "settings.strip.onlyWhileRunningHint": "此显示中提供商的应用或 CLI（Claude Code、Codex 等）都没有运行时将隐藏。",


  "settings.strip.desktopSlide": "屏幕边缘栏平滑滑出",


  "settings.strip.desktopSlideMs": "滑动时长",


  "settings.strip.desktopGradient": "屏幕边缘栏使用柔和渐变",


  "whatsNew.title": "新功能",


  "whatsNew.close": "关闭",


  "whatsNew.video": "介绍此版本新功能的短视频",


  "settings.whatsNew.title": "新功能",


  "settings.whatsNew.label": "更新后显示新功能",


  "settings.whatsNew.hint": "更新后首次打开面板时显示一次：版本说明，以及更新附带的短视频（如有）。关闭窗口后视频即被删除。",


  "rate.perMinute": "{tokens}/分钟",


  "settings.strip.tokenRate": "每分钟实时令牌数（Claude、Codex），托盘悬停提示中也会显示",
  "settings.strip.showResetTime": "在每个百分比旁显示距重置的时间",


  "settings.strip.desktopEdge": "屏幕边缘",


  "settings.strip.desktopEdgeHint": "停靠在屏幕边缘（右侧、左侧或顶部），几乎看不见；指针移上去时滑出。",


  "settings.cards.tokscale": "通过 tokscale 再加约 30 个工具（Gemini CLI、Copilot、Kiro…）",


  "settings.cards.tokscaleHint": "用 bunx 或 npx 运行开源的 tokscale（需要 bun 或 Node.js），它会下载自身和价格表。读取这些工具本地日志的频率最多每 30 分钟一次。",


  "settings.balances.title": "自定义余额",


  "settings.balances.desc": "New API、One API、Sub2API 或你自己的接口：在 Custom balances 卡片上显示其余额",


  "settings.balances.name": "名称",


  "settings.balances.preset": "类型",


  "settings.balances.custom": "自定义接口",


  "settings.balances.url": "地址",


  "settings.balances.env": "存放密钥的环境变量（OTU_…）",


  "settings.balances.userId": "用户 ID",


  "settings.balances.path": "路径",


  "settings.balances.remaining": "余额位置",


  "settings.balances.used": "已用位置",


  "settings.balances.total": "总额位置",


  "settings.balances.divisor": "除以",


  "settings.balances.currency": "货币",


  "settings.balances.auth": "密钥请求头",


  "settings.balances.remove": "移除",


  "settings.balances.add": "添加余额",


  "settings.balances.save": "保存",


  "settings.balances.saved": "已保存。打开 Custom balances 卡片即可查看。",


  "settings.balances.invalid": "未保存：请检查地址、变量名（以 OTU_ 开头，后接 A–Z、0–9、_）和路径。",


  "settings.balances.hint": "密钥本身从不保存：把它放进环境变量并填写变量名。路径指向响应中的位置，例如 data.balance。",


  "year.title": "全年用量",


  "year.streak": "连续 {days} 天",


  "year.summary": "最长连续 {longest} 天 · 活跃 {active} 天 · {tokens} 个 token",


  "year.cell": "{date}：{tokens} 个 token",


  "settings.cards.yearHeatmap": "在 Claude 和 Codex 详情页显示一年的每日用量和连续天数",


  "settings.cards.keepUsage": "保留日志已被删除的用量",


  "settings.cards.keepUsageHint": "Claude Code 默认 30 天后删除日志。每天的 token 会保存在应用数据文件夹中，全年视图和导出仍会计入。",


  "settings.export.title": "用量导出",


  "settings.export.desc": "每日 token 和最新限额，以 CSV 和 JSON 保存到“下载”文件夹",


  "settings.export.now": "立即导出",


  "settings.export.done": "已保存：{path}",


  "settings.export.failed": "无法写入导出文件。",


  "settings.export.daily": "每天重新写入一次",


  "card.sessions.cache": "缓存 {time}",


  "card.sessions.cacheHint": "此会话的提示缓存剩余时间。过期后，下一条提示会重新发送全部上下文，消耗更多限额。",


  "settings.cards.cacheTimer": "Claude 会话的提示缓存剩余时间",


  "settings.cards.contextFill": "每个会话的上下文窗口占用",


  "spend.planMultiple": "{name}：套餐的 {times} 倍",


  "spend.planMultipleHint": "按 API 价格计算的 30 天（{cost}）是套餐月费（{price}）的 {times} 倍。",


  "settings.plans.title": "订阅",


  "settings.plans.desc": "每个套餐的月费，用来与按 API 价格计算的用量对比",


  "settings.plans.multiple": "在花费汇总中按价格倍数显示每个套餐的用量",


  "settings.plans.price": "{name}：月费",


  "settings.claudeCode.retention": "Claude Code 日志保留",


  "settings.claudeCode.retentionDays": "{days} 天",


  "settings.claudeCode.retentionHint": "Claude Code 启动时会删除更早的记录。小时网格、项目和花费都从这些记录读取。",


  "settings.alerts.refills": "限额在重置前恢复时（重置额度或部分恢复）",


  "settings.alerts.refillPoints": "至少恢复",


  "settings.alerts.points": "{points} 个百分点",


  "settings.strip.followDetail": "详细显示：每项限额及距重置的时间",


  "settings.strip.activityDots": "代理工作时（绿）或等待你时（黄）在图标上显示圆点",


  "settings.strip.desktopClickThroughKey": "按住此键可点击或拖动",


  "settings.cards.title": "卡片上",


  "settings.cards.desc": "概览中限额以外显示的内容",


  "settings.cards.liveSessions": "在 Claude Code 和 Codex 卡片上显示运行中的会话",


  "settings.cards.spend": "卡片下方的花费汇总",


  "settings.cards.spendTools": "同时统计这些工具自己的记录",


  "alert.refill.title": "{provider}：{label} 提前恢复",


  "alert.refill.body": "{percent}% 已重新可用。",


  "settings.strip.followActive": "跟随当前应用",


  "settings.strip.followActiveHint": "你正在使用的窗口中的 AI 工具排在最前面。",


  "settings.strip.desktopClickThrough": "让点击穿透到后面的窗口",


  "spend.title": "花费",


  "spend.today": "今天",


  "spend.yesterday": "昨天",


  "spend.month": "30 天",


  "spend.cost": "费用",


  "spend.tokens": "令牌",


  "spend.models": "模型，近 30 天（按令牌）",


  "settings.strip.desktopCycle": "轮流",


  "settings.strip.desktopCycleHint": "一个小组件，每个提供商显示 8 秒",


  "settings.theme.christmas": "圣诞节",


  "settings.theme.glass": "玻璃",


  "settings.theme.glassHint": "模糊面板后面的桌面 (Windows 11)",


  "label.Installed models": "已安装模型",


  "label.Loaded now": "当前已加载",


  "label.Vouchers": "代金券",


  "label.Cash": "现金",


  "label.Requests today": "今日请求",


  "label.Requests this month": "本月请求",


  "label.Models": "模型",


  "label.Token Plan usage": "Token Plan 用量",


  "card.customize": "自定义行",


  "card.customizeHint": "拖动行来调整顺序，隐藏不需要的行。Ctrl+Z 撤销，Esc 关闭。",


  "card.customizeMove": "移动 {row}",


  "card.customizeShow": "显示 {row}",


  "card.customizeHide": "隐藏 {row}",


  "card.customizeReset": "恢复默认",


  "card.customizeDone": "完成",


  "weekDays.capacity": "按本周的模型使用比例，整个额度约为 {tokens} 个令牌，按 API 价格约值 {cost}。",


  "weekDays.capacityTokens": "按本周的模型使用比例，整个额度约为 {tokens} 个令牌。",


  "card.copyImage": "复制为图片",


  "card.imageCopied": "已复制到剪贴板",


  "card.imageCopyFailed": "无法复制图片",


  "settings.privacy.title": "隐私",


  "settings.privacy.hideWhenSharing": "屏幕共享时隐藏",


  "settings.privacy.hideWhenSharingHint": "面板和桌面小组件不会出现在屏幕共享、录屏或截图中，你自己仍然可以看到。Windows 不会告诉应用屏幕正在共享，因此通知区域的数字和任务栏显示仅在你演示或有人远程控制这台电脑时隐藏。",


  "settings.backup.reset": "重置所有设置",


  "settings.backup.resetHint": "所有偏好设置都将恢复为默认值。你的提供商、账户和项目预算会保留。应用将重新启动。",


  "settings.backup.resetConfirm": "重置并重新启动",


  "settings.backup.resetCancel": "取消",


  "settings.backup.resetError": "无法重置设置。",


  "settings.proxy.title": "代理",


  "settings.proxy.desc": "通过代理服务器发送提供商、状态页面和更新请求。",


  "settings.proxy.enable": "使用代理",


  "settings.proxy.url": "代理地址",


  "settings.proxy.save": "保存",


  "settings.proxy.saved": "已保存，从下一个请求开始生效。",


  "settings.proxy.invalid": "这不是代理地址。请使用带主机名的 http://、https://、socks5:// 或 socks5h://，例如 http://127.0.0.1:8080。",


  "settings.proxy.error": "无法保存代理。",


  "card.showUsed": "显示已用量",


  "card.showLeft": "显示剩余量",

  "settings.category.usage": "用量",

  "settings.category.taskbar": "任务栏和桌面",

  "settings.category.appearance": "外观",

  "settings.category.app": "应用",
  "settings.strip.position": "位置",
  "settings.strip.positionLeft": "左侧",
  "settings.strip.positionRight": "右侧",

  "settings.strip.positionCenter": "居中",
  "settings.strip.offset": "偏移量 (px)",
  "settings.strip.positionHint": "右侧位于通知区域旁。另一侧跟随 Windows 的图标对齐方式：图标居中时在左边缘，靠左时在任务栏中间。该显示不会遮挡开始、应用和小组件。偏移量随显示缩放比例调整。",
  "settings.strip.enable": "在任务栏显示",
  "settings.strip.enableHint": "Windows 没有为此提供官方位置，因此更新可能会移动或隐藏它。开启时通知区域只显示应用图标；选择其他图标样式会关闭此显示。",
  "settings.strip.preview": "预览",
  "settings.strip.providers": "提供商（最多 {max} 个）",
  "settings.strip.providersHint": "勾选以显示，拖动以排序。此顺序仅用于此显示。",
  "settings.strip.monitors": "显示在",
  "settings.strip.monitorsPrimary": "主任务栏",
  "settings.strip.monitorsAll": "所有任务栏",
  "settings.strip.monitorsPick": "选择显示器",
  "settings.strip.monitorMain": "{name}（主）",
  "settings.strip.monitorDisconnected": "{name}（未连接）",
  "settings.strip.monitorNoTaskbar": "{name}（无任务栏）",
  "settings.strip.monitorsHint": "只有带任务栏的显示器才会显示。请在 Windows 任务栏设置中开启在所有显示器上显示任务栏。",
  "settings.accounts.title": "额外账户",
  "settings.accounts.desc": "跟踪第二个 Claude 或 Codex 登录（例如工作和个人），各自显示在单独的卡片上。",
  "settings.accounts.provider": "服务商",
  "settings.accounts.label": "账户名称",
  "settings.accounts.labelPlaceholder": "工作、个人…",
  "settings.accounts.add": "添加并登录",
  "settings.accounts.signIn": "登录",
  "settings.accounts.copyPath": "复制文件夹路径",
  "settings.accounts.remove": "移除",
  "settings.accounts.confirmRemove": "再次点击以移除",
  "settings.accounts.addFailed": "无法添加账户。",
  "settings.accounts.hint": "添加后会打开一个终端，只需登录一次。登录信息保存在该账户自己的文件夹中，不会影响你平时的登录。若也要在终端中使用该账户，请将 CLAUDE_CONFIG_DIR 或 CODEX_HOME 指向该文件夹。",
  "settings.claudeCode.title": "Claude Code 状态栏",
  "settings.claudeCode.desc": "让 Claude Code 把自己的 5 小时和每周用量交给应用，Claude 卡片向 Anthropic 查询的次数会大大减少，也更少触发速率限制。",
  "settings.claudeCode.label": "使用 Claude Code 的状态栏",
  "settings.claudeCode.hint": "会在 Claude 的 settings.json 中添加一条命令，用 Windows 自带的 curl 将用量发送给应用，关闭时将其移除。你自己的状态栏会照常运行；如果没有，Claude Code 的状态栏保持为空。",
  "settings.claudeCode.other": "Claude Code 已在运行你自己的状态栏。要在其中添加命令需要 Git for Windows，因此此选项保持关闭。",
  "settings.claudeCode.unreadable": "无法将 Claude 的 settings.json 读取为 JSON，因此未作更改。",
  "settings.strip.lineMode": "{name} 显示的数值",
  "settings.strip.dailyBudget": "每日预算",
  "settings.strip.everyDay": "每天",
  "settings.strip.weekdays": "周一至周五",
  "settings.strip.customDays": "自定义",
  "settings.strip.invalidShares": "请输入总和为 100% 的整数百分比以保存更改。",
  "settings.strip.sessionDaily": "会话 + 今天",
  "settings.strip.showLineLabels": "显示标签 (H, W, T)",
  "settings.strip.lineBoth": "两者",
  "settings.strip.colorMode": "按用量着色",
  "settings.strip.colorHeat": "热度（黄 → 橙 → 红）",
  "settings.strip.colorTraffic": "红绿灯（绿 → 黄 → 红）",
  "settings.strip.colorCool": "冷色（蓝 → 紫 → 红）",
  "settings.strip.colorMono": "简洁，仅接近上限时变红",

  "settings.strip.colorPace": "按速度",
  "settings.strip.colorThresholds": "自定义阈值",
  "settings.strip.colorOff": "关闭",
  "settings.strip.drag": "拖动 {name}",
  "settings.strip.font": "字体",
  "settings.strip.size": "大小",
  "settings.strip.bold": "粗体",
  "settings.strip.showPercentSign": "显示 % 符号",
  "settings.strip.customTextColor": "自定义文字颜色",
  "settings.strip.warnAt": "警告阈值",
  "settings.strip.criticalAt": "严重阈值",
  "settings.strip.usageColorsHint": "根据已用额度的比例。",
  "settings.strip.reset": "重置外观",
  "settings.strip.desktop": "在桌面上显示",
  "settings.strip.desktopHint": "可拖到任意位置的小组件，点击即可打开面板，鼠标悬停可查看额度何时重置。数值上升时会闪烁，之后以强调色显示一分钟。全屏应用在前台时会自动隐藏。下方的提供商和外观设置同样适用于它们。",
  "settings.strip.desktopLayout": "小组件",
  "settings.strip.desktopRow": "并排",

  "settings.strip.desktopColumn": "竖排",
  "settings.strip.desktopSeparate": "分开显示",
  "settings.strip.desktopPlate": "背景不透明度",
  "settings.strip.desktopLogo": "标志",
  "settings.strip.desktopLogoBrand": "彩色",
  "settings.strip.desktopLogoWhite": "白色",
  "settings.strip.desktopLogoBlack": "黑色",
  "settings.strip.desktopOnTop": "始终置顶",
  "settings.strip.desktopSnap": "吸附到屏幕边缘和彼此",
  "settings.strip.desktopLocked": "锁定位置（鼠标悬停时变透明）",

  "settings.strip.desktopBars": "数字下方显示进度条",
  "settings.tray.perProviderHint": "如果图标被放进了 ^ 里，请在任务栏设置中打开它，让它显示在时钟旁。",
  "settings.tray.openTaskbarSettings": "打开任务栏设置",
  "settings.tray.provider": "提供商",
  "settings.tray.metric": "指标",
  "settings.tray.color": "颜色",
  "settings.tray.colorTitle": "通知区域百分比文字颜色",
  "settings.tray.paceColor": "按速度着色",
  "settings.tray.paceColorHint": "绿色：余量充足。黄色：进度正常。红色：重置前将会用尽。",
  "settings.tray.auto": "自动",
  "settings.tray.tightest": "用量最高",
  "settings.theme.title": "主题",
  "settings.theme.desc": "深色（纯黑）、浅色或圣诞节",
  "settings.theme.light": "浅色",
  "settings.theme.dark": "深色",
  "settings.theme.darkHint": "纯黑，适合 OLED 屏幕",
  "settings.language.title": "语言",
  "settings.language.desc": "应用界面的显示语言",
  "settings.language.system": "Windows 默认",
  "settings.language.loadFailed": "无法加载所选语言。",
  "settings.shortcut.title": "全局快捷键",
  "settings.shortcut.desc": "在任何位置显示面板",
  "settings.shortcut.pressKeys": "请按键…",
  "settings.shortcut.clickToSet": "单击以设置",
  "settings.shortcut.record": "按下按键以录制快捷键",
  "settings.shortcut.clear": "清除快捷键",
  "settings.shortcut.win": "Win",
  "settings.shortcut.hint": "录制时按 Esc 可清除。",
  "settings.startOnLogin.title": "启动",
  "settings.startOnLogin.desc": "登录 Windows 时打开 OpenTokenUsage",
  "settings.startOnLogin.label": "登录时启动",
  "settings.backup.title": "设置备份",
  "settings.backup.desc": "把你的偏好设置迁移到另一台电脑。不包括登录信息和账号。",
  "settings.backup.export": "导出",
  "settings.backup.import": "导入并重启",
  "settings.backup.saved": "已保存到 {path}",
  "settings.backup.exportError": "无法保存备份。",
  "settings.backup.importError": "无法读取文件。",
  "settings.backup.notBackup": "这不是 OpenTokenUsage 的设置备份。",
  "settings.alerts.title": "通知",
  "settings.alerts.desc": "用量阈值、使用速度、限额重置，以及将在七天或24小时内到期的已保存重置",
  "settings.alerts.label": "用量通知",
  "settings.panel.title": "面板",
  "settings.panel.desc": "面板打开的位置。标题栏中的图钉可让面板保持在其他窗口之上。",
  "settings.panel.remember": "记住位置",
  "settings.panel.rememberHint": "拖动标题栏移动面板后，下次会在同一位置打开，而不是在任务栏上方。",
  "settings.panel.navSide": "提供商栏",
  "settings.panel.navLeft": "左侧",
  "settings.panel.navRight": "右侧",
  "settings.alerts.levels": "通知级别",
  "settings.alerts.ticksHint": "进度条会在每个级别处显示刻度。",
  "settings.alerts.perProvider": "按提供商",
  "settings.alerts.sameAsAll": "与所有提供商相同",
  "settings.alerts.spikes": "会话消耗 Token 远快于平时时（多半是代理陷入了循环）",
  "settings.alerts.none": "无",
  "settings.alerts.sound": "声音",
  "settings.alerts.play": "播放",
  "settings.alerts.chooseFile": "使用自己的声音…",
  "settings.alerts.fileHint": "支持 MP3、WAV、OGG 或 M4A。较长的声音会在 {seconds} 秒处截断。",
  "settings.alerts.fileError": "无法播放此文件。请尝试 MP3 或 WAV 文件。",
  "settings.alerts.fileTooLarge": "此文件超过 {mb} MB。请选择更短的声音。",
  "sound.windows": "Windows 默认",
  "sound.chime": "钟声",
  "sound.glass": "玻璃",
  "sound.steel": "钢鼓",
  "sound.pizzicato": "拨弦",
  "sound.retro": "复古",
  "sound.two-tone": "双音",
  "sound.three-tone": "三音",
  "sound.rise": "上扬",
  "sound.none": "无声音",
  "sound.custom": "我的声音：{name}",
  "settings.plugins.title": "提供商",
  "settings.plugins.desc": "勾选以启用提供商，拖动以排序。眼睛图标可在时钟旁的通知区域图标中显示或隐藏该提供商。",
  "settings.plugins.inTray": "在通知区域图标中显示。点击可隐藏（侧边菜单中仍保留）。",
  "settings.plugins.notInTray": "不在通知区域图标中显示。点击可显示。",

  "overview.noProviders": "未启用任何提供商",
  "tools.find": "查找我的工具",
  "tools.searching": "正在查找您的 AI 工具…",
  "tools.found": "已启用：{names}",
  "tools.noneFound": "未找到新工具。请先在该工具的应用或 CLI 中登录，然后重新查找。",
  "status.minor": "服务降级",
  "status.major": "部分中断",
  "status.critical": "严重中断",
  "status.maintenance": "维护",
  "status.open": "打开状态页",

  "card.retry": "重试",
  "error.runInTerminal": "在终端中运行 {cmd}",
  "error.envSteps": "通过“API 密钥”复制密钥，然后打开“环境变量”，新建名为 {name} 的用户变量并粘贴密钥。下次刷新时即可生效。",
  "error.openEnvEditor": "打开环境变量",
  "card.updated": "已更新：{time}",
  "card.justNow": "刚刚",
  "card.minutesAgo": "{n}分钟前",
  "card.hoursAgo": "{n}小时前",
  "card.daysAgo": "{n}天前",
  "card.availableIn": "{time}后可用",
  "card.limitReached": "已达上限",
  "card.valueLeft": "剩余 {value}",
  "card.percentCap": "上限 {value}%",
  "card.amountLimit": "上限 {value}",
  "card.sessions.title": "运行中的会话",
  "card.sessions.busy": "工作中",
  "card.sessions.shell": "正在运行命令",
  "card.sessions.idle": "空闲",
  "card.sessions.waiting": "等待你操作",
  "card.sessions.context": "上下文 {percent}%",
  "card.sessions.compactSoon": "即将压缩",
  "detail.cost": "费用",
  "detail.models": "模型",
  "heatmap.title": "按小时统计的用量（最近 4 周）",
  "weekDays.title": "每周限额（按天）",
  "weekDays.day": "{day}：约占每周限额的 {percent}",
  "weekDays.note": "目前已用的每周限额 {percent}，按每天 Token 的费用分摊（来自本地日志）。",
  "weekDays.loadFailed": "无法读取每天的用量。几分钟后会再试。",
  "heatmap.peak": "最忙时段：{day} {hour}",
  "heatmap.cell": "{day} {hour}：{tokens} 个 Token",
  "heatmap.dayTotal": "{day}（4 周合计）：{tokens} 个 Token",
  "heatmap.unreadable": "无法读取的日志文件：{count} 个",
  "projects.title": "项目",
  "projects.thisMonth": "本月",
  "projects.lastMonth": "上月",
  "projects.weeklyLimit": "每周限额",
  "projects.total": "合计",
  "projects.tokens": "{tokens} 个 token",
  "projects.noBranch": "无分支",
  "projects.unknown": "未知文件夹",
  "projects.more": "再显示 {count} 个",
  "projects.less": "收起",
  "projects.empty": "该月没有用量。",
  "projects.emptyWeek": "本周限额期间没有用量。",
  "projects.unattributed": "{cost} 未能归入任何项目。",
  "projects.apiPrices": "按 API 标价计算：这些用量通过 API 使用时的费用，不是你的套餐账单。",
  "projects.unpriced": "显示费用需要 bun 或 Node.js（用于 ccusage），因此显示 token 数。",
  "projects.unpricedFailed": "ccusage 暂时无法计算本月费用，因此显示 token 数；几分钟后会再试。",
  "projects.unpricedFailedWeek": "ccusage 暂时无法计算本周限额期间的费用，因此显示 token 数；几分钟后会再试。",
  "projects.loadFailed": "无法读取项目。几分钟后会再试。",
  "projects.forecast": "按此速度，月底将达 {cost}",
  "projects.budget": "月度预算",
  "projects.budgetSave": "保存",
  "projects.budgetRemove": "移除",
  "projects.budgetInvalid": "请输入金额，例如 50 或 1,250.50。",
  "projects.budgetUsed": "已用预算的 {percent}（{budget} 中的 {spent}）",
  "projects.export": "导出 CSV",
  "projects.saved": "已保存到 {path}",
  "projects.exportFailed": "无法保存文件。",
  "projects.alert.title": "{project} 预算（{provider}）",
  "projects.alert.body": "月度预算 {budget} 已用 {percent}：目前为 {spent}。",

  "pace.ahead": "余量充足",
  "pace.onTrack": "进度正常",
  "pace.behind": "将会用尽",
  "pace.limitIn": "{time}后达到上限",
  "pace.usedAtReset": "重置时已用 {percent}%",
  "pace.leftAtReset": "重置时剩余 {percent}%",
  "pace.runsOutIn": "{time}后用尽",
  "pace.short": "不足 {value}",
  "pace.deficit": "超出 {value}",
  "pace.markerHint": "竖线表示均匀用量：本周期已过去 {percent}%",

  "reset.soon": "即将重置",
  "reset.in": "{time}后重置",
  "reset.todayAt": "今天 {time} 重置",
  "reset.tomorrowAt": "明天 {time} 重置",
  "reset.onDateAt": "{date} {time} 重置",
  "alert.threshold.title": "{provider}：{label} 已用 {percent}%",
  "alert.threshold.left": "{provider}：{label} 剩余 {percent}%",
  "alert.reset.title": "{provider}：{label} 已重置",
  "alert.reset.body": "你的额度已再次可用。",
  "alert.pace.title": "{provider}：{label} 即将用完",
  "alert.pace.body": "按当前速度，将在 {time} 后达到上限，早于重置时间。",
  "alert.spike.title": "{provider}：{folder} 的 Token 消耗很快",
  "alert.spike.body": "一刻钟内用了 {tokens} 个 Token，是平时的 {times} 倍。是不是有代理陷入了循环？",
  "alert.update.title": "OpenTokenUsage {version} 已就绪",
  "alert.update.install": "立即更新",
  "alert.update.learnMore": "了解详细信息",
  "alert.signIn.title": "{provider}：请重新登录",
  "alert.signIn.body": "重新登录之前，它的用量不会更新。",

  "sparkline.peak": "峰值 {value}",
  "sparkline.summary": "{label}：{days}天，最新 {latest}（{date}），峰值 {peak}。",

  "about.viewChangelog": "查看更新日志",
  "about.windowsPort": "Windows 移植版",
  "about.source": "源代码",
  "support.buyMeACoffee": "请我喝杯咖啡",
  "support.navLabel": "支持 OpenTokenUsage",
  "support.title": "每次开发都有它相伴",
  "support.body": "OpenTokenUsage 在你开发时盯着各项额度，免得上限在灵感正浓时让你措手不及。新增服务商、API 变更后的修复，以及每一种语言的翻译，都由一位开发者持续完成。",
  "support.ask": "如果你用 AI 做出的东西开始带来收入，不妨分一点给一路陪着你的这个应用。一杯咖啡能支撑开发投入的时间，也让更新持续下去。",
  "support.later": "以后再说",
  "support.starAsk": "也可以在 GitHub 上点个星标：免费，还能帮助更多人发现这个应用。",
  "star.title": "喜欢 OpenTokenUsage 吗？",
  "star.body": "在 GitHub 上点个星标是免费的，还能帮助更多人发现它。",
  "star.button": "在 GitHub 上点星标",
  "faq.title": "常见问题",
  "faq.notDetected.q": "某个服务商显示未检测到，怎么办？",
  "faq.notDetected.a": "OpenTokenUsage 读取服务商自己的应用或 CLI 保存在这台电脑上的登录信息。请在那里登录；如果卡片上出现按钮，也可以用它（它会在终端中运行登录命令），然后刷新。",
  "faq.refresh.q": "用量多久刷新一次？",
  "faq.refresh.a": "在 {settings} → {autoRefresh} 中设置。{smart} 在用量变化时每 2 分钟检查一次（Claude 每 10 分钟），不变时逐渐放慢到 15 分钟。点击右下角的倒计时会立即刷新；手动刷新过的服务商要等 5 分钟才能再次刷新。",
  "faq.rateLimited.q": "为什么 Claude 显示达到速率限制？",
  "faq.rateLimited.a": "Anthropic 允许每个登录每小时读取约 30 次用量，这个额度与 Claude Code 及其他显示你用量的工具共享。用完后，Anthropic 会要求等待最多一小时，应用会遵守这个时间，即使重启也一样。若要减少查询，请开启 {settings} → {claudeCode}：Claude Code 会把自己的用量交给应用。",
  "faq.accounts.q": "可以追踪第二个 Claude 或 Codex 账户吗？",
  "faq.accounts.a": "可以：{settings} → {accounts} 可以添加一个拥有独立登录和卡片的账户。正在运行的 WSL 发行版中的另一个登录会显示为以“· WSL”结尾的独立卡片。",
  "faq.taskbar.q": "不打开面板也能看到用量吗？",
  "faq.taskbar.a": "可以。{settings} → {tray} 可以在时钟旁为每个服务商显示数字或标志，{strip} 会把会话和每周用量直接显示在任务栏上，{alerts} 会在你选择的用量水平提醒你。",
  "faq.privacy.q": "我的数据会离开这台电脑吗？",
  "faq.privacy.a": "没有遥测、没有分析，也没有应用自己的服务器。应用会使用这台电脑上已有的登录与你使用的服务商通信，也会访问它们的状态页面，以及用于更新的 GitHub。设置和缓存的用量都保存在这台电脑上。",
  "faq.update.q": "如何更新？",
  "faq.update.a": "应用每 15 分钟检查一次，并会自动下载新版本。准备好后会收到通知，左下角会显示“{restart}”。使用 WinGet：winget upgrade PowerUserZ.OpenTokenUsage",
  "faq.askOnGitHub": "没找到答案？到 GitHub 提问",
  "changelog.title": "发行说明",
  "changelog.back": "返回",
  "changelog.loading": "正在获取版本信息…",
  "changelog.failed": "无法加载发行说明",
  "changelog.failedHint": "请检查网络连接，或几分钟后重试。",
  "changelog.tryAgain": "重试",
  "changelog.releasedOn": "发布于 {date}",
  "changelog.unpublished": "未发布的版本",
  "changelog.olderVersions": "在找旧版本？",
  "changelog.fullChangelog": "查看完整更新日志",
  "changelog.noNotes": "v{version} 没有发行说明",
  "changelog.noNotesHint": "这可能是预发布版本或本地构建。",
  "changelog.viewAll": "在 GitHub 上查看所有版本",

  "label.Session": "会话",
  "label.Weekly": "每周",
  "label.Claude Weekly": "Claude 每周",
  "label.Argon Weekly": "Argon 每周",
  "label.Monthly": "每月",
  "label.Today": "今天",
  "label.Yesterday": "昨天",
  "label.Last 30 Days": "近30天",
  "label.Cache Hit Rate": "缓存命中率",
  "label.Credits": "额度",
  "label.Balance": "余额",
  "label.Status": "状态",
  "label.API keys": "API 密钥",
  "label.Dashboard": "仪表板",
  "label.Usage dashboard": "用量仪表板",
  "label.Usage Trend": "用量趋势",
  "label.Rate Limit Resets": "限额重置次数",
  "label.Extra usage spent": "额外用量支出",
  "label.Reviews": "审查",
  "label.Requests": "请求",
  "label.Total usage": "总用量",
  "label.Auto usage": "Auto 模式用量",
  "label.API usage": "API 用量",
  "label.On-demand": "按需",
}
