import type { Messages } from "@/locales/en"

export { default as pluginErrors } from "./plugin-errors/de-DE"

export const messages: Messages = {
  "banked.available": "{count} verfügbar",
  "banked.expiresIn": "{count} Reset(s) verfallen in {time}",
  "banked.unknownExpiry": "{count} Reset(s): Ablaufdatum unbekannt",
  "banked.kind.session": "5-Stunden-Reset",
  "banked.kind.weekly": "Wöchentlicher Reset",
  "banked.kind.fable": "Fable-Reset",
  "banked.kind.full": "Vollständiger Reset",
  "banked.kind.any": "Reset",
  "banked.fableNote": "Setzt das 5-Stunden-Limit und das Fable-Limit zurück. Das Wochenlimit erhält nur zurück, was Fable verbraucht hat.",
  "banked.openUsage": "Nutzungsseite zum Einlösen öffnen",
  "banked.linkFailed": "Nutzungsseite konnte nicht geöffnet werden. Erneut versuchen.",
  "banked.alertTitle": "{provider}: Resets verfallen bald",
  "banked.alertBody": "{count} Reset(s) verfallen in {time}. Öffne die Nutzungsseite des Anbieters zum Einlösen.",
  "app.minimize": "In Infobereich minimieren",
  "app.close": "Schließen",
  "app.pin": "Im Vordergrund halten",
  "app.unpin": "Nicht mehr im Vordergrund halten",
  "tray.showStats": "Statistik anzeigen",
  "tray.goToSettings": "Einstellungen",
  "tray.debugLevel": "Protokollebene",
  "tray.copyLogPath": "Protokollpfad kopieren",
  "tray.about": "Über OpenTokenUsage",
  "tray.quit": "Beenden",

  "nav.home": "Startseite",
  "nav.help": "Hilfe",
  "nav.settings": "Einstellungen",
  "settings.loadFailed": "Die Einstellungen konnten nicht geladen werden.",
  "nav.refreshUsage": "Nutzung aktualisieren",
  "nav.disablePlugin": "Plug-In deaktivieren",
  "nav.inspect": "Element untersuchen",

  "footer.downloading": "Update-Download: {progress} %",
  "footer.downloadingIndeterminate": "Update wird heruntergeladen…",
  "footer.restartToUpdate": "Zum Aktualisieren neu starten",
  "footer.installing": "Wird installiert…",
  "footer.updatesSoon": "Updates in Kürze",
  "footer.updateFailed": "Update fehlgeschlagen",
  "footer.updateCheckFailed": "Suche nach Updates fehlgeschlagen",
  "footer.updateDownloadFailed": "Update konnte nicht heruntergeladen werden",
  "footer.updateInstallFailed": "Update konnte nicht installiert werden",
  "footer.refreshing": "Wird aktualisiert…",
  "footer.paused": "Angehalten",
  "footer.nextUpdate": "Aktualisierung in {time}",
  "footer.refreshNow": "Jetzt aktualisieren",

  "duration.dh": "{d} T. {h} Std.",
  "duration.hm": "{h} Std. {m} Min.",
  "duration.ms": "{m} Min. {s} Sek.",
  "duration.m": "{m} Min.",
  "duration.s": "{s} Sek.",
  "duration.lt1m": "<1 Min.",

  "settings.autoRefresh.title": "Automatische Aktualisierung",
  "settings.autoRefresh.desc": "Wie oft die Nutzung abgerufen wird",
  "settings.autoRefresh.minutes": "{n} Min.",
  "settings.autoRefresh.smart": "Intelligent",
  "settings.autoRefresh.smartHint": "Prüft nach Nutzungsänderungen alle 2 Minuten. Bleibt die Nutzung einige Prüfungen lang gleich, verlängert sich der Abstand pro Konto auf 5, 10 und schließlich 15 Minuten.",
  "settings.autoRefresh.hour": "1 Stunde",
  "settings.usageMode.title": "Nutzungsanzeige",
  "settings.usageMode.desc": "Verbleibende oder verbrauchte Menge anzeigen",
  "settings.usageMode.left": "Verbleibend",
  "settings.usageMode.used": "Verbraucht",
  "settings.usageMode.workdays": "Wochentempo an Arbeitstagen",
  "settings.usageMode.workdaysHint": "Nur Montag bis Freitag zählen, damit ein ruhiges Wochenende nicht wie freier Spielraum aussieht.",
  "settings.currency.title": "Währung",
  "settings.currency.desc": "Kosten in einer anderen Währung zu einem selbst eingegebenen Kurs anzeigen",
  "settings.currency.rate": "1 USD in {code}",
  "settings.currency.hint": "Der Kurs wird nicht online abgerufen: Aktualisieren Sie ihn ab und zu. Die Anbieter rechnen in US-Dollar ab.",
  "settings.resetTimers.title": "Zurücksetzungszeit",
  "settings.resetTimers.desc": "Countdown oder Uhrzeit",
  "settings.resetTimers.relative": "Relativ",
  "settings.resetTimers.absolute": "Absolut",
  "settings.resetTimers.todayAt": "heute um {time}",
  "settings.timeFormat.title": "Zeitformat",
  "settings.timeFormat.desc": "12- oder 24-Stunden-Format",
  "settings.timeFormat.auto": "Automatisch",
  "settings.timeFormat.12h": "12 Stunden",
  "settings.timeFormat.24h": "24 Stunden",
  "settings.tray.clock": "App-Symbol neben der Uhr anzeigen",
  "settings.tray.clockHint": "Bei deaktivierter Option bleibt das Symbol im Menü für ausgeblendete Symbole.",
  "settings.tray.clockError": "Kein Zugriff auf die Einstellungen des Windows-Infobereichs.",
  "settings.tray.title": "Taskleistensymbol",
  "settings.tray.desc": "Was neben der Uhr auf der Taskleiste angezeigt wird",
  "settings.tray.icon": "Symbol",
  "settings.tray.percent": "Prozent",
  "settings.tray.bars": "Balken",
  "settings.tray.numbers": "Zahl je Anbieter",
  "settings.tray.logos": "Logo je Anbieter",
  "settings.tray.logoColors": "Farbige Logos",
  "settings.strip.title": "Taskleisten-Leiste (experimentell)",
  "settings.strip.desc": "Anbieterlogos mit Sitzungs- und Wochennutzung in der Taskleiste.",

  "settings.widgets.title": "Desktop-Widgets",

  "settings.widgets.desc": "Anbieterlogos mit Sitzungs- und Wochennutzung, an beliebiger Stelle auf dem Desktop.",

  "settings.stripLook.title": "Aussehen von Leiste und Widgets",

  "settings.stripLook.desc": "Die Anbieter, die Schrift und die Farben, die Leiste und Widgets gemeinsam haben.",

  "settings.categories": "Einstellungsbereiche",


  "settings.cards.sessionsOnOverview": "Auch in der Übersicht (aus: nur auf der Detailseite einer Karte)",


  "settings.newBadge": "Neu",


  "settings.plugins.signedOut": "Abgemeldet",


  "settings.claudeCode.desktopLogin": "Anmeldung der Claude-App verwenden",


  "settings.claudeCode.desktopLoginHint": "Ist Claude Code nicht angemeldet, liest die Claude-Karte die Nutzung mit der Anmeldung der Claude-App. Sie wird nur gelesen, nie erneuert.",


  "settings.configBroken": "Nicht gespeichert: {path} ist kein gültiges JSON. Datei korrigieren oder löschen, dann erneut speichern.",


  "settings.strip.desktopEdgeSide": "Rand",


  "settings.strip.desktopEdgeRight": "Rechts",


  "settings.strip.desktopEdgeLeft": "Links",


  "settings.strip.desktopEdgeTop": "Oben",


  "settings.strip.desktopPinned": "Bildschirmrand-Leiste offen halten (auch per Pin-Taste)",


  "settings.strip.onlyWhileRunning": "Nur während ein KI-Tool läuft",


  "settings.strip.onlyWhileRunningHint": "Die Leiste verschwindet, solange keine App und keine CLI ihrer Anbieter (Claude Code, Codex, …) läuft.",


  "settings.strip.desktopSlide": "Bildschirmrand-Leiste sanft herausgleiten lassen",


  "settings.strip.desktopSlideMs": "Gleitdauer",


  "settings.strip.desktopGradient": "Sanfter Farbverlauf an der Bildschirmrand-Leiste",


  "whatsNew.title": "Neuigkeiten",


  "whatsNew.close": "Schließen",


  "whatsNew.video": "Ein kurzes Video zu den Neuerungen dieser Version",


  "settings.whatsNew.title": "Neuigkeiten",


  "settings.whatsNew.label": "Nach einem Update die Neuigkeiten zeigen",


  "settings.whatsNew.hint": "Einmal, wenn sich das Panel nach einem Update zum ersten Mal öffnet: die Versionshinweise und ein kurzes Video, wenn das Update eines mitbringt. Das Video wird gelöscht, sobald Sie das Fenster schließen.",


  "rate.perMinute": "{tokens}/Min.",


  "settings.strip.tokenRate": "Live-Token pro Minute (Claude, Codex), auch im Hover-Text des Infobereichs",
  "settings.strip.showResetTime": "Zeit bis zum Zurücksetzen neben jedem Prozentwert",


  "settings.strip.desktopEdge": "Bildschirmrand",


  "settings.strip.desktopEdgeHint": "Am Bildschirmrand (rechts, links oder oben) angedockt, fast nicht zu sehen; gleitet unter dem Mauszeiger heraus.",


  "settings.cards.tokscale": "Rund 30 weitere Tools über tokscale (Gemini CLI, Copilot, Kiro…)",


  "settings.cards.tokscaleHint": "Startet das quelloffene tokscale mit bunx oder npx (bun oder Node.js nötig), das sich und seine Preisliste herunterlädt. Es liest die lokalen Protokolle dieser Tools höchstens alle 30 Minuten.",


  "settings.balances.title": "Eigene Guthaben",


  "settings.balances.desc": "New API, One API, Sub2API oder ein eigener Endpunkt: ihr Guthaben auf der Karte „Custom balances“",


  "settings.balances.name": "Name",


  "settings.balances.preset": "Typ",


  "settings.balances.custom": "Eigener Endpunkt",


  "settings.balances.url": "Adresse",


  "settings.balances.env": "Umgebungsvariable mit dem Schlüssel (OTU_…)",


  "settings.balances.userId": "Benutzer-ID",


  "settings.balances.path": "Pfad",


  "settings.balances.remaining": "Guthaben unter",


  "settings.balances.used": "Verbraucht unter",


  "settings.balances.total": "Gesamt unter",


  "settings.balances.divisor": "Teilen durch",


  "settings.balances.currency": "Währung",


  "settings.balances.auth": "Schlüssel-Header",


  "settings.balances.remove": "Entfernen",


  "settings.balances.add": "Guthaben hinzufügen",


  "settings.balances.save": "Speichern",


  "settings.balances.saved": "Gespeichert. Schalten Sie die Karte „Custom balances“ ein, um sie zu sehen.",


  "settings.balances.invalid": "Nicht gespeichert: Prüfen Sie die Adresse, den Variablennamen (OTU_, dann A–Z, 0–9, _) und die Pfade.",


  "settings.balances.hint": "Der Schlüssel selbst wird nie gespeichert: Legen Sie ihn in eine Umgebungsvariable und geben Sie deren Namen ein. Pfade zeigen in die Antwort, etwa data.balance.",


  "year.title": "Nutzung im Jahr",


  "year.streak": "{days} Tage in Folge",


  "year.summary": "Längste Serie {longest} Tage · {active} aktive Tage · {tokens} Tokens",


  "year.cell": "{date}: {tokens} Tokens",


  "settings.cards.yearHeatmap": "Ein Jahr tägliche Nutzung mit Serien auf den Detailseiten von Claude und Codex",


  "settings.cards.keepUsage": "Nutzung behalten, deren Protokolle gelöscht wurden",


  "settings.cards.keepUsageHint": "Claude Code löscht seine Protokolle standardmäßig nach 30 Tagen. Die Tokens jedes Tages bleiben im Datenordner der App, damit Jahresansicht und Export sie weiter zählen.",


  "settings.export.title": "Nutzungsexport",


  "settings.export.desc": "Tägliche Tokens und die letzten Limits als CSV und JSON in Downloads",


  "settings.export.now": "Jetzt exportieren",


  "settings.export.done": "Gespeichert: {path}",


  "settings.export.failed": "Der Export konnte nicht geschrieben werden.",


  "settings.export.daily": "Einmal täglich neu schreiben",


  "card.sessions.cache": "Cache {time}",


  "card.sessions.cacheHint": "Restzeit des Prompt-Caches dieser Sitzung. Danach sendet der nächste Prompt den ganzen Kontext erneut und verbraucht mehr vom Limit.",


  "settings.cards.cacheTimer": "Restzeit des Prompt-Caches einer Claude-Sitzung",


  "settings.cards.contextFill": "Wie voll das Kontextfenster jeder Sitzung ist",


  "spend.planMultiple": "{name}: {times}× sein Tarif",


  "spend.planMultipleHint": "30 Tage zu API-Preisen ({cost}) sind das {times}-Fache des monatlichen Tarifpreises ({price}).",


  "settings.plans.title": "Abonnements",


  "settings.plans.desc": "Was jeder Tarif im Monat kostet, im Vergleich zur Nutzung zu API-Preisen",


  "settings.plans.multiple": "In der Ausgabenübersicht die Nutzung jedes Tarifs als Vielfaches seines Preises zeigen",


  "settings.plans.price": "{name}: Monatspreis",


  "settings.claudeCode.retention": "Claude-Code-Protokolle aufbewahren:",


  "settings.claudeCode.retentionDays": "{days} Tage",


  "settings.claudeCode.retentionHint": "Claude Code löscht ältere Transkripte beim Start. Stundenraster, Projekte und Ausgaben werden daraus gelesen.",


  "settings.alerts.refills": "Wenn sich ein Limit vor dem Zurücksetzen auffüllt (ein Reset-Guthaben oder teilweise)",


  "settings.alerts.refillPoints": "Um mindestens",


  "settings.alerts.points": "{points} Punkte",


  "settings.strip.followDetail": "Ausführlich: jedes Limit mit der Zeit bis zum Zurücksetzen",


  "settings.strip.activityDots": "Punkt am Logo, solange sein Agent arbeitet (grün) oder auf dich wartet (gelb)",


  "settings.strip.desktopClickThroughKey": "Diese Taste halten zum Klicken oder Ziehen",


  "settings.cards.title": "Auf den Karten",


  "settings.cards.desc": "Was die Übersicht neben den Limits zeigt",


  "settings.cards.liveSessions": "Laufende Claude-Code- und Codex-Sitzungen auf ihren Karten",


  "settings.cards.spend": "Ausgabenübersicht unter den Karten",


  "settings.cards.spendTools": "Auch die eigenen Aufzeichnungen dieser Tools zählen",


  "alert.refill.title": "{provider}: {label} vorzeitig aufgefüllt",


  "alert.refill.body": "{percent} % sind wieder verfügbar.",


  "settings.strip.followActive": "Aktiver App folgen",


  "settings.strip.followActiveHint": "Das KI-Tool im Fenster, das du gerade nutzt, steht vorne.",


  "settings.strip.desktopClickThrough": "Klicks an das Fenster dahinter durchlassen",


  "spend.title": "Ausgaben",


  "spend.today": "Heute",


  "spend.yesterday": "Gestern",


  "spend.month": "30 Tage",


  "spend.cost": "Kosten",


  "spend.tokens": "Tokens",


  "spend.models": "Modelle, letzte 30 Tage (nach Tokens)",


  "settings.strip.desktopCycle": "Abwechselnd",


  "settings.strip.desktopCycleHint": "Ein Widget, das jeden Anbieter 8 Sekunden lang zeigt",


  "settings.theme.christmas": "Weihnachten",


  "settings.theme.glass": "Glas",


  "settings.theme.glassHint": "Zeichnet den Desktop hinter dem Fenster weich (Windows 11)",


  "label.Installed models": "Installierte Modelle",


  "label.Loaded now": "Gerade geladen",


  "label.Vouchers": "Gutscheine",


  "label.Cash": "Bargeld",


  "label.Requests today": "Anfragen heute",


  "label.Requests this month": "Anfragen diesen Monat",


  "label.Models": "Modelle",


  "label.Token Plan usage": "Token-Plan-Nutzung",


  "card.customize": "Zeilen anpassen",


  "card.customizeHint": "Ziehen Sie die Zeilen in die gewünschte Reihenfolge und blenden Sie nicht benötigte aus. Strg+Z macht rückgängig, Esc schließt.",


  "card.customizeMove": "{row} verschieben",


  "card.customizeShow": "{row} anzeigen",


  "card.customizeHide": "{row} ausblenden",


  "card.customizeReset": "Auf Standard zurücksetzen",


  "card.customizeDone": "Fertig",


  "weekDays.capacity": "Beim Modellmix dieser Woche umfasst das ganze Limit etwa {tokens} Token, zu API-Preisen {cost} wert.",


  "weekDays.capacityTokens": "Beim Modellmix dieser Woche umfasst das ganze Limit etwa {tokens} Token.",


  "card.copyImage": "Als Bild kopieren",


  "card.imageCopied": "In die Zwischenablage kopiert",


  "card.imageCopyFailed": "Das Bild konnte nicht kopiert werden",


  "settings.privacy.title": "Datenschutz",


  "settings.privacy.hideWhenSharing": "Bei Bildschirmfreigabe ausblenden",


  "settings.privacy.hideWhenSharingHint": "Der Bereich und die Desktop-Widgets erscheinen nie in Bildschirmfreigaben, Aufnahmen oder Screenshots; Sie selbst sehen sie weiterhin. Windows teilt Apps nicht mit, wann der Bildschirm freigegeben wird, daher werden die Zahlen im Infobereich und die Taskleisten-Leiste nur ausgeblendet, während Sie präsentieren oder jemand diesen PC fernsteuert.",


  "settings.backup.reset": "Alle Einstellungen zurücksetzen",


  "settings.backup.resetHint": "Alle Einstellungen kehren zu ihren Standardwerten zurück. Ihre Anbieter, Konten und Projektbudgets bleiben erhalten. Die App startet neu.",


  "settings.backup.resetConfirm": "Zurücksetzen und neu starten",


  "settings.backup.resetCancel": "Abbrechen",


  "settings.backup.resetError": "Die Einstellungen konnten nicht zurückgesetzt werden.",


  "settings.proxy.title": "Proxy",


  "settings.proxy.desc": "Anfragen an Anbieter, Statusseiten und Updates über einen Proxyserver senden.",


  "settings.proxy.enable": "Proxy verwenden",


  "settings.proxy.url": "Proxyadresse",


  "settings.proxy.save": "Speichern",


  "settings.proxy.saved": "Gespeichert; gilt ab der nächsten Anfrage.",


  "settings.proxy.invalid": "Das ist keine Proxyadresse. Verwenden Sie http://, https://, socks5:// oder socks5h:// mit einem Host, zum Beispiel http://127.0.0.1:8080.",


  "settings.proxy.error": "Der Proxy konnte nicht gespeichert werden.",


  "card.showUsed": "Verbrauch anzeigen",


  "card.showLeft": "Rest anzeigen",

  "settings.category.usage": "Nutzung",

  "settings.category.taskbar": "Taskleiste und Desktop",

  "settings.category.appearance": "Darstellung",

  "settings.category.app": "App",
  "settings.strip.position": "Position",
  "settings.strip.positionLeft": "Links",
  "settings.strip.positionRight": "Rechts",

  "settings.strip.positionCenter": "Mitte",
  "settings.strip.offset": "Abstand (px)",
  "settings.strip.positionHint": "Rechts liegt neben dem Infobereich. Die andere Seite richtet sich nach der Ausrichtung der Taskleistensymbole: am linken Rand, wenn sie zentriert sind, in der Mitte, wenn sie links stehen. Die Leiste hält sich von Start, Apps und Widgets fern. Der Abstand wird mit der Anzeige skaliert.",
  "settings.strip.enable": "In der Taskleiste anzeigen",
  "settings.strip.enableHint": "Windows bietet dafür keinen offiziellen Platz, daher kann ein Update die Anzeige verschieben oder ausblenden. Solange sie an ist, zeigt der Infobereich nur das App-Symbol; ein anderer Symbolstil schaltet die Leiste aus.",
  "settings.strip.preview": "Vorschau",
  "settings.strip.providers": "Anbieter (höchstens {max})",
  "settings.strip.providersHint": "Zum Anzeigen anhaken, zum Sortieren ziehen. Diese Reihenfolge gilt nur für die Leiste.",
  "settings.strip.monitors": "Anzeigen auf",
  "settings.strip.monitorsPrimary": "Haupt-Taskleiste",
  "settings.strip.monitorsAll": "Alle Taskleisten",
  "settings.strip.monitorsPick": "Monitore wählen",
  "settings.strip.monitorMain": "{name} (Haupt)",
  "settings.strip.monitorDisconnected": "{name} (nicht verbunden)",
  "settings.strip.monitorNoTaskbar": "{name} (keine Taskleiste)",
  "settings.strip.monitorsHint": "Ein Monitor zeigt die Leiste nur, wenn er eine Taskleiste hat: Schalten Sie in den Taskleisten-Einstellungen von Windows die Taskleiste auf allen Bildschirmen ein.",
  "settings.accounts.title": "Weitere Konten",
  "settings.accounts.desc": "Verfolgen Sie ein zweites Claude- oder Codex-Konto, etwa beruflich und privat, jedes auf einer eigenen Karte.",
  "settings.accounts.provider": "Anbieter",
  "settings.accounts.label": "Kontoname",
  "settings.accounts.labelPlaceholder": "Arbeit, Privat…",
  "settings.accounts.add": "Hinzufügen und anmelden",
  "settings.accounts.signIn": "Anmelden",
  "settings.accounts.copyPath": "Ordnerpfad kopieren",
  "settings.accounts.remove": "Entfernen",
  "settings.accounts.confirmRemove": "Zum Entfernen erneut klicken",
  "settings.accounts.addFailed": "Das Konto konnte nicht hinzugefügt werden.",
  "settings.accounts.hint": "Beim Hinzufügen öffnet sich ein Terminal, in dem Sie sich einmal anmelden. Die Anmeldung bleibt im eigenen Ordner des Kontos, Ihre übliche Anmeldung bleibt unberührt. Um das Konto auch im Terminal zu nutzen, setzen Sie CLAUDE_CONFIG_DIR oder CODEX_HOME auf diesen Ordner.",
  "settings.claudeCode.title": "Claude-Code-Statuszeile",
  "settings.claudeCode.desc": "Claude Code übergibt seine eigene 5-Stunden- und Wochennutzung an die App, sodass die Claude-Karte Anthropic viel seltener abfragt und seltener ins Ratenlimit läuft.",
  "settings.claudeCode.label": "Statuszeile von Claude Code verwenden",
  "settings.claudeCode.hint": "Fügt der settings.json von Claude einen Befehl hinzu, der die Nutzung mit curl, das Windows mitbringt, an die App sendet; beim Ausschalten wird er entfernt. Eine eigene Statuszeile läuft weiter wie bisher; ohne eine bleibt die von Claude Code leer.",
  "settings.claudeCode.other": "Claude Code führt bereits eine eigene Statuszeile von Ihnen aus. Um sie zu ergänzen, ist Git for Windows nötig, daher bleibt diese Option aus.",
  "settings.claudeCode.unreadable": "Die settings.json von Claude konnte nicht als JSON gelesen werden und wurde daher nicht geändert.",
  "settings.strip.lineMode": "Angezeigte Werte für {name}",
  "settings.strip.dailyBudget": "Tagesbudget",
  "settings.strip.everyDay": "Jeden Tag",
  "settings.strip.weekdays": "Montag bis Freitag",
  "settings.strip.customDays": "Benutzerdefiniert",
  "settings.strip.invalidShares": "Zum Speichern ganze Prozentwerte eingeben, die zusammen 100 % ergeben.",
  "settings.strip.sessionDaily": "Sitzung + Heute",
  "settings.strip.showLineLabels": "Kürzel anzeigen (H, W, T)",
  "settings.strip.lineBoth": "Beide",
  "settings.strip.colorMode": "Nach Nutzung einfärben",
  "settings.strip.colorHeat": "Hitze (Gelb → Orange → Rot)",
  "settings.strip.colorTraffic": "Ampel (Grün → Gelb → Rot)",
  "settings.strip.colorCool": "Kühl (Blau → Lila → Rot)",
  "settings.strip.colorMono": "Schlicht, nur kurz vor dem Limit rot",

  "settings.strip.colorPace": "Nach Tempo",
  "settings.strip.colorThresholds": "Eigene Schwellen",
  "settings.strip.colorOff": "Aus",
  "settings.strip.drag": "{name} ziehen",
  "settings.strip.font": "Schriftart",
  "settings.strip.size": "Größe",
  "settings.strip.bold": "Fett",
  "settings.strip.showPercentSign": "%-Zeichen anzeigen",
  "settings.strip.customTextColor": "Eigene Textfarbe",
  "settings.strip.warnAt": "Warnung ab",
  "settings.strip.criticalAt": "Kritisch ab",
  "settings.strip.usageColorsHint": "Nach dem bereits verbrauchten Anteil des Limits.",
  "settings.strip.reset": "Aussehen zurücksetzen",
  "settings.strip.desktop": "Auf dem Desktop anzeigen",
  "settings.strip.desktopHint": "Widgets, die Sie an jede Stelle ziehen können; ein Klick öffnet den Bereich, und mit dem Mauszeiger darüber sehen Sie, wann die Limits zurückgesetzt werden. Ein steigender Wert blinkt und bleibt dann eine Minute in der Akzentfarbe. Solange eine Vollbild-App im Vordergrund ist, werden sie ausgeblendet. Die Anbieter und das Aussehen unten gelten auch für sie.",
  "settings.strip.desktopLayout": "Widgets",
  "settings.strip.desktopRow": "Nebeneinander",

  "settings.strip.desktopColumn": "Untereinander",
  "settings.strip.desktopSeparate": "Einzeln",
  "settings.strip.desktopPlate": "Deckkraft des Hintergrunds",
  "settings.strip.desktopLogo": "Logos",
  "settings.strip.desktopLogoBrand": "Farbig",
  "settings.strip.desktopLogoWhite": "Weiß",
  "settings.strip.desktopLogoBlack": "Schwarz",
  "settings.strip.desktopOnTop": "Immer im Vordergrund",
  "settings.strip.desktopSnap": "An Bildschirmrändern und aneinander ausrichten",
  "settings.strip.desktopLocked": "Position sperren (unter dem Mauszeiger durchsichtig)",

  "settings.strip.desktopBars": "Balken unter den Zahlen",
  "settings.tray.perProviderHint": "Landet ein Symbol unter ^, schalten Sie es in den Taskleisteneinstellungen ein, damit es neben der Uhr bleibt.",
  "settings.tray.openTaskbarSettings": "Taskleisteneinstellungen öffnen",
  "settings.tray.provider": "Anbieter",
  "settings.tray.metric": "Metrik",
  "settings.tray.color": "Farbe",
  "settings.tray.colorTitle": "Textfarbe der Prozentanzeige",
  "settings.tray.paceColor": "Nach Tempo färben",
  "settings.tray.paceColorHint": "Grün: viel Spielraum. Gelb: genau im Plan. Rot: reicht nicht bis zum Zurücksetzen.",
  "settings.tray.auto": "Automatisch",
  "settings.tray.tightest": "Am stärksten genutzt",
  "settings.theme.title": "Design",
  "settings.theme.desc": "Dunkel (reines Schwarz), hell oder Weihnachten",
  "settings.theme.light": "Hell",
  "settings.theme.dark": "Dunkel",
  "settings.theme.darkHint": "Reines Schwarz, ideal für OLED-Bildschirme",
  "settings.language.title": "Sprache",
  "settings.language.desc": "Sprache der App-Texte",
  "settings.language.system": "Windows-Standard",
  "settings.language.loadFailed": "Die ausgewählte Sprache konnte nicht geladen werden.",
  "settings.shortcut.title": "Globale Tastenkombination",
  "settings.shortcut.desc": "Bereich von überall aus anzeigen",
  "settings.shortcut.pressKeys": "Tasten drücken…",
  "settings.shortcut.clickToSet": "Zum Festlegen klicken",
  "settings.shortcut.record": "Tasten für die Tastenkombination drücken",
  "settings.shortcut.clear": "Tastenkombination löschen",
  "settings.shortcut.win": "Win",
  "settings.shortcut.hint": "Zum Löschen während der Aufzeichnung Esc drücken.",
  "settings.startOnLogin.title": "Autostart",
  "settings.startOnLogin.desc": "OpenTokenUsage bei der Anmeldung bei Windows öffnen",
  "settings.startOnLogin.label": "Beim Anmelden starten",
  "settings.backup.title": "Einstellungssicherung",
  "settings.backup.desc": "Übertragen Sie Ihre Einstellungen auf einen anderen Computer. Anmeldungen und Konten sind nicht enthalten.",
  "settings.backup.export": "Exportieren",
  "settings.backup.import": "Importieren und neu starten",
  "settings.backup.saved": "Gespeichert unter {path}",
  "settings.backup.exportError": "Die Sicherung konnte nicht gespeichert werden.",
  "settings.backup.importError": "Die Datei konnte nicht gelesen werden.",
  "settings.backup.notBackup": "Das ist keine Einstellungssicherung von OpenTokenUsage.",
  "settings.alerts.title": "Benachrichtigungen",
  "settings.alerts.desc": "Nutzungsschwellen, Verbrauchstempo, Limit-Resets und gespeicherte Resets, die in sieben Tagen oder 24 Stunden verfallen",
  "settings.alerts.label": "Nutzungsbenachrichtigungen",
  "settings.panel.title": "Bereich",
  "settings.panel.desc": "Wo sich der Bereich öffnet. Die Stecknadel in der Titelleiste hält ihn über anderen Fenstern.",
  "settings.panel.remember": "Position merken",
  "settings.panel.rememberHint": "Ziehen Sie den Bereich an der Titelleiste an eine Stelle; beim nächsten Mal öffnet er sich dort statt über der Taskleiste.",
  "settings.panel.navSide": "Anbieterleiste",
  "settings.panel.navLeft": "Links",
  "settings.panel.navRight": "Rechts",
  "settings.alerts.levels": "Benachrichtigen bei",
  "settings.alerts.ticksHint": "Die Balken zeigen an jeder Stufe eine Kerbe.",
  "settings.alerts.perProvider": "Pro Anbieter",
  "settings.alerts.sameAsAll": "Wie bei allen Anbietern",
  "settings.alerts.spikes": "Wenn eine Sitzung Tokens viel schneller als üblich verbraucht (oft hängt ein Agent in einer Schleife)",
  "settings.alerts.none": "keine",
  "settings.alerts.sound": "Ton",
  "settings.alerts.play": "Abspielen",
  "settings.alerts.chooseFile": "Eigenen Ton verwenden…",
  "settings.alerts.fileHint": "MP3, WAV, OGG oder M4A. Längere Töne werden nach {seconds} Sekunden abgeschnitten.",
  "settings.alerts.fileError": "Diese Datei lässt sich nicht abspielen. Versuchen Sie eine MP3- oder WAV-Datei.",
  "settings.alerts.fileTooLarge": "Diese Datei ist größer als {mb} MB. Wählen Sie einen kürzeren Ton.",
  "sound.windows": "Windows-Standard",
  "sound.chime": "Glockenspiel",
  "sound.glass": "Glas",
  "sound.steel": "Steeldrum",
  "sound.pizzicato": "Pizzicato",
  "sound.retro": "Retro",
  "sound.two-tone": "Zwei Töne",
  "sound.three-tone": "Drei Töne",
  "sound.rise": "Aufsteigend",
  "sound.none": "Kein Ton",
  "sound.custom": "Eigener Ton: {name}",
  "settings.plugins.title": "Anbieter",
  "settings.plugins.desc": "Zum Aktivieren anhaken, zum Sortieren ziehen. Das Auge blendet den Anbieter im Infobereich-Symbol neben der Uhr ein oder aus.",
  "settings.plugins.inTray": "Wird im Infobereich-Symbol angezeigt. Klicken, um ihn dort auszublenden (bleibt im Seitenmenü).",
  "settings.plugins.notInTray": "Im Infobereich-Symbol ausgeblendet. Klicken, um ihn dort anzuzeigen.",

  "overview.noProviders": "Keine Anbieter aktiviert",
  "tools.find": "Meine Tools suchen",
  "tools.searching": "Deine KI-Tools werden gesucht…",
  "tools.found": "Aktiviert: {names}",
  "tools.noneFound": "Nichts Neues gefunden. Melde dich zuerst in der App oder CLI des Tools an und suche dann erneut.",
  "status.minor": "Eingeschränkter Dienst",
  "status.major": "Teilausfall",
  "status.critical": "Schwerer Ausfall",
  "status.maintenance": "Wartung",
  "status.open": "Statusseite öffnen",

  "card.retry": "Wiederholen",
  "error.runInTerminal": "{cmd} im Terminal ausführen",
  "error.envSteps": "Kopieren Sie Ihren Schlüssel über „API-Schlüssel“, öffnen Sie dann die Umgebungsvariablen und legen Sie eine Benutzervariable namens {name} mit diesem Schlüssel an. Die nächste Aktualisierung übernimmt sie.",
  "error.openEnvEditor": "Umgebungsvariablen öffnen",
  "card.updated": "Aktualisiert {time}",
  "card.justNow": "gerade eben",
  "card.minutesAgo": "vor {n} Min.",
  "card.hoursAgo": "vor {n} Std.",
  "card.daysAgo": "vor {n} T.",
  "card.availableIn": "Verfügbar in {time}",
  "card.limitReached": "Limit erreicht",
  "card.valueLeft": "{value} übrig",
  "card.percentCap": "Limit {value} %",
  "card.amountLimit": "Limit {value}",
  "card.sessions.title": "Laufende Sitzungen",
  "card.sessions.busy": "Arbeitet",
  "card.sessions.shell": "Führt einen Befehl aus",
  "card.sessions.idle": "Inaktiv",
  "card.sessions.waiting": "Wartet auf Sie",
  "card.sessions.context": "Kontext {percent} %",
  "card.sessions.compactSoon": "Wird bald komprimiert",
  "detail.cost": "Kosten",
  "detail.models": "Modelle",
  "heatmap.title": "Nutzung nach Uhrzeit, letzte 4 Wochen",
  "weekDays.title": "Wochenlimit nach Tag",
  "weekDays.day": "{day}: etwa {percent} des Wochenlimits",
  "weekDays.note": "Die bisher genutzten {percent} des Wochenlimits, aufgeteilt nach den Kosten der Tokens jedes Tages (aus lokalen Logs).",
  "weekDays.loadFailed": "Die Tage konnten nicht gelesen werden. In ein paar Minuten wird es erneut versucht.",
  "heatmap.peak": "Am meisten: {day} {hour}",
  "heatmap.cell": "{day} {hour}: {tokens} Tokens",
  "heatmap.dayTotal": "{day}, alle 4 Wochen: {tokens} Tokens",
  "heatmap.unreadable": "Nicht lesbare Protokolldateien: {count}",
  "projects.title": "Projekte",
  "projects.thisMonth": "Dieser Monat",
  "projects.lastMonth": "Letzter Monat",
  "projects.weeklyLimit": "Wochenlimit",
  "projects.total": "Gesamt",
  "projects.tokens": "{tokens} Tokens",
  "projects.noBranch": "Kein Branch",
  "projects.unknown": "Unbekannter Ordner",
  "projects.more": "{count} weitere anzeigen",
  "projects.less": "Weniger anzeigen",
  "projects.empty": "Keine Nutzung in diesem Monat.",
  "projects.emptyWeek": "Keine Nutzung in diesem Wochenlimit.",
  "projects.unattributed": "{cost} ließ sich keinem Projekt zuordnen.",
  "projects.apiPrices": "Zu API-Listenpreisen: was diese Nutzung über die API kosten würde, nicht was Ihr Plan berechnet.",
  "projects.unpriced": "Kosten brauchen bun oder Node.js (für ccusage), daher werden Tokens angezeigt.",
  "projects.unpricedFailed": "ccusage konnte diesen Monat gerade nicht bepreisen, daher werden Tokens angezeigt; in ein paar Minuten versucht es es erneut.",
  "projects.unpricedFailedWeek": "ccusage konnte dieses Wochenlimit gerade nicht bepreisen, daher werden Tokens angezeigt; in ein paar Minuten versucht es es erneut.",
  "projects.loadFailed": "Die Projekte konnten nicht gelesen werden. In ein paar Minuten wird es erneut versucht.",
  "projects.forecast": "{cost} bis Monatsende bei diesem Tempo",
  "projects.budget": "Monatsbudget",
  "projects.budgetSave": "Speichern",
  "projects.budgetRemove": "Entfernen",
  "projects.budgetInvalid": "Geben Sie einen Betrag ein, etwa 50 oder 1.250,50.",
  "projects.budgetUsed": "{percent} des Budgets verbraucht ({spent} von {budget})",
  "projects.export": "Als CSV exportieren",
  "projects.saved": "Gespeichert unter {path}",
  "projects.exportFailed": "Die Datei konnte nicht gespeichert werden.",
  "projects.alert.title": "Budget für {project} ({provider})",
  "projects.alert.body": "{percent} des Monatsbudgets von {budget} verbraucht: bisher {spent}.",

  "pace.ahead": "Viel Spielraum",
  "pace.onTrack": "Genau im Plan",
  "pace.behind": "Reicht nicht",
  "pace.limitIn": "Limit in {time}",
  "pace.usedAtReset": "{percent} % verbraucht beim Zurücksetzen",
  "pace.leftAtReset": "{percent} % übrig beim Zurücksetzen",
  "pace.runsOutIn": "Aufgebraucht in {time}",
  "pace.short": "{value} zu wenig",
  "pace.deficit": "{value} im Defizit",
  "pace.markerHint": "Die Linie zeigt ein gleichmäßiges Tempo: {percent} % des Zeitraums sind vorbei",

  "reset.soon": "Wird bald zurückgesetzt",
  "reset.in": "Wird in {time} zurückgesetzt",
  "reset.todayAt": "Wird heute um {time} zurückgesetzt",
  "reset.tomorrowAt": "Wird morgen um {time} zurückgesetzt",
  "reset.onDateAt": "Wird am {date} um {time} zurückgesetzt",
  "alert.threshold.title": "{provider}: {label} bei {percent} % verbraucht",
  "alert.threshold.left": "{provider}: {label} noch {percent} % übrig",
  "alert.reset.title": "{provider}: {label} zurückgesetzt",
  "alert.reset.body": "Das Limit ist wieder verfügbar.",
  "alert.pace.title": "{provider}: {label} wird knapp",
  "alert.pace.body": "Bei diesem Tempo ist das Limit in {time} erreicht – vor dem Zurücksetzen.",
  "alert.spike.title": "{provider}: {folder} verbraucht Tokens sehr schnell",
  "alert.spike.body": "{tokens} Tokens in einer Viertelstunde, {times}× so viel wie üblich. Hängt ein Agent in einer Schleife?",
  "alert.update.title": "OpenTokenUsage {version} ist bereit",
  "alert.update.install": "Jetzt aktualisieren",
  "alert.update.learnMore": "Weitere Informationen",
  "alert.signIn.title": "{provider}: erneut anmelden",
  "alert.signIn.body": "Die Nutzung wird erst wieder aktualisiert, wenn Sie sich erneut anmelden.",

  "sparkline.peak": "Höchstwert {value}",
  "sparkline.summary": "{label}: {days} Tage, zuletzt {latest} am {date}, Höchstwert {peak}.",

  "about.viewChangelog": "Änderungsprotokoll anzeigen",
  "about.windowsPort": "Windows-Portierung",
  "about.source": "Quellcode",
  "support.buyMeACoffee": "Spendieren Sie mir einen Kaffee",
  "support.navLabel": "OpenTokenUsage unterstützen",
  "support.title": "Ihr Begleiter bei jedem Projekt",
  "support.body": "OpenTokenUsage behält Ihre Limits im Blick, während Sie entwickeln, damit Sie kein Limit mitten in einer Idee überrascht. Ein einzelner Entwickler hält es am Laufen: neue Anbieter, Korrekturen, wenn sich eine API ändert, und jede Übersetzung.",
  "support.ask": "Wenn sich das, was Sie mit KI entwickeln, langsam auszahlt, geben Sie der App, die die ganze Zeit an Ihrer Seite war, ein wenig zurück. Ein Kaffee bezahlt die investierten Stunden und hält die Updates am Laufen.",
  "support.later": "Vielleicht später",
  "support.starAsk": "Oder vergeben Sie einen Stern auf GitHub: Das ist kostenlos und hilft anderen, die App zu finden.",
  "star.title": "Gefällt Ihnen OpenTokenUsage?",
  "star.body": "Ein Stern auf GitHub ist kostenlos und hilft anderen, die App zu finden.",
  "star.button": "Stern auf GitHub vergeben",
  "faq.title": "Häufige Fragen",
  "faq.notDetected.q": "Ein Anbieter wird nicht erkannt. Was nun?",
  "faq.notDetected.a": "OpenTokenUsage liest die Anmeldung, die die App oder CLI des Anbieters auf diesem PC gespeichert hat. Melden Sie sich dort an oder verwenden Sie die Schaltfläche auf der Karte, falls sie angezeigt wird (sie führt den Anmeldebefehl in einem Terminal aus), und aktualisieren Sie dann.",
  "faq.refresh.q": "Wie oft wird die Nutzung aktualisiert?",
  "faq.refresh.a": "Das legen Sie unter {settings} → {autoRefresh} fest. {smart} prüft alle 2 Minuten, solange sich die Nutzung ändert (Claude alle 10), und verlangsamt auf 15 Minuten, wenn nicht. Ein Klick auf den Countdown unten rechts aktualisiert sofort; ein von Hand aktualisierter Anbieter wartet 5 Minuten bis zum nächsten Mal.",
  "faq.rateLimited.q": "Warum meldet Claude ein Ratenlimit?",
  "faq.rateLimited.a": "Anthropic erlaubt pro Anmeldung etwa 30 Nutzungsabfragen pro Stunde, geteilt mit Claude Code und jedem anderen Tool, das Ihre Nutzung anzeigt. Sind sie aufgebraucht, verlangt Anthropic eine Wartezeit von bis zu einer Stunde, und die App hält sich daran, auch nach einem Neustart. Um seltener abzufragen, aktivieren Sie {settings} → {claudeCode}: Claude Code übergibt dann seine eigene Nutzung an die App.",
  "faq.accounts.q": "Kann ich ein zweites Claude- oder Codex-Konto verfolgen?",
  "faq.accounts.a": "Ja: {settings} → {accounts} fügt eines mit eigener Anmeldung und eigener Karte hinzu. Eine andere Anmeldung in einer laufenden WSL-Distribution erhält eine eigene Karte, die auf „· WSL“ endet.",
  "faq.taskbar.q": "Kann ich die Nutzung sehen, ohne das Panel zu öffnen?",
  "faq.taskbar.a": "Ja. {settings} → {tray} kann neben der Uhr eine Zahl oder ein Logo pro Anbieter anzeigen, {strip} zeigt Sitzungs- und Wochennutzung direkt auf der Taskleiste, und {alerts} warnt Sie bei den Werten, die Sie wählen.",
  "faq.privacy.q": "Verlassen meine Daten diesen PC?",
  "faq.privacy.a": "Es gibt keine Telemetrie, keine Analyse und keinen eigenen Server. Die App spricht mit den Anbietern, die Sie nutzen, über die Anmeldung, die schon auf diesem PC ist, mit deren Statusseiten und mit GitHub für Updates. Einstellungen und zwischengespeicherte Nutzung bleiben auf diesem PC.",
  "faq.update.q": "Wie aktualisiere ich?",
  "faq.update.a": "Die App prüft alle 15 Minuten und lädt eine neue Version selbst herunter. Ist sie bereit, informiert Sie eine Benachrichtigung, und unten links erscheint „{restart}“. Mit WinGet: winget upgrade PowerUserZ.OpenTokenUsage",
  "faq.askOnGitHub": "Keine Antwort gefunden? Fragen Sie auf GitHub",
  "changelog.title": "Versionshinweise",
  "changelog.back": "Zurück",
  "changelog.loading": "Versionsinformationen werden abgerufen…",
  "changelog.failed": "Versionshinweise konnten nicht geladen werden",
  "changelog.failedHint": "Prüfen Sie Ihre Internetverbindung oder versuchen Sie es in ein paar Minuten erneut.",
  "changelog.tryAgain": "Erneut versuchen",
  "changelog.releasedOn": "Veröffentlicht am {date}",
  "changelog.unpublished": "Unveröffentlichte Version",
  "changelog.olderVersions": "Ältere Versionen gesucht?",
  "changelog.fullChangelog": "Vollständiges Änderungsprotokoll anzeigen",
  "changelog.noNotes": "Keine Versionshinweise für v{version}",
  "changelog.noNotesHint": "Möglicherweise eine Vorabversion oder ein lokaler Build.",
  "changelog.viewAll": "Alle Versionen auf GitHub anzeigen",

  "label.Session": "Sitzung",
  "label.Weekly": "Wöchentlich",
  "label.Claude Weekly": "Claude wöchentlich",
  "label.Argon Weekly": "Argon wöchentlich",
  "label.Monthly": "Monatlich",
  "label.Today": "Heute",
  "label.Yesterday": "Gestern",
  "label.Last 30 Days": "Letzte 30 Tage",
  "label.Cache Hit Rate": "Cache-Trefferquote",
  "label.Credits": "Guthaben",
  "label.Balance": "Saldo",
  "label.Status": "Status",
  "label.API keys": "API-Schlüssel",
  "label.Dashboard": "Dashboard",
  "label.Usage dashboard": "Nutzungs-Dashboard",
  "label.Usage Trend": "Nutzungstrend",
  "label.Rate Limit Resets": "Limit-Zurücksetzungen",
  "label.Extra usage spent": "Ausgaben für Zusatznutzung",
  "label.Reviews": "Überprüfungen",
  "label.Requests": "Anfragen",
  "label.Total usage": "Gesamtnutzung",
  "label.Auto usage": "Auto-Nutzung",
  "label.API usage": "API-Nutzung",
  "label.On-demand": "Nach Bedarf",
}
