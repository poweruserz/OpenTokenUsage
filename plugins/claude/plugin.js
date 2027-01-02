(function () {
  const DEFAULT_CLAUDE_HOME = "~/.claude"
  const CRED_FILE_NAME = ".credentials.json"
  const KEYCHAIN_SERVICE_PREFIX = "Claude Code"
  const PROD_BASE_API_URL = "https://api.anthropic.com"
  const PROD_REFRESH_URL = "https://platform.claude.com/v1/oauth/token"
  const PROD_CLIENT_ID = "9d1c250a-e61b-44d9-88ed-5944d1962f5e"
  const NON_PROD_CLIENT_ID = "22422756-60c9-4084-8eb7-27705fd5cf9a"
  // An extra account's folder may be in use by a Claude Code too, which renews ahead of expiry while it
  // runs: so refresh only once the token has expired.
  const REFRESH_BUFFER_MS = 0
  const DESKTOP_SESSION_EXPIRED = "Claude session expired. Open Claude and sign in again."
  const DESKTOP_UNREADABLE = "Couldn't read Claude's config.json. Check its file permissions or log into Claude again."
  // NOTE: the host runs every probe in a fresh runtime, so nothing at module scope survives
  // between probes. The host remembers 429s (answering them without a network call); anything
  // else that must persist lives in pluginDataDir.

  function utf8DecodeBytes(bytes) {
    // Prefer native TextDecoder when available (QuickJS may not expose it).
    if (typeof TextDecoder !== "undefined") {
      try {
        return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes))
      } catch {}
    }

    // Minimal UTF-8 decoder (replacement char on invalid sequences).
    let out = ""
    for (let i = 0; i < bytes.length; ) {
      const b0 = bytes[i] & 0xff
      if (b0 < 0x80) {
        out += String.fromCharCode(b0)
        i += 1
        continue
      }

      // 2-byte
      if (b0 >= 0xc2 && b0 <= 0xdf) {
        if (i + 1 >= bytes.length) {
          out += "\ufffd"
          break
        }
        const b1 = bytes[i + 1] & 0xff
        if ((b1 & 0xc0) !== 0x80) {
          out += "\ufffd"
          i += 1
          continue
        }
        const cp = ((b0 & 0x1f) << 6) | (b1 & 0x3f)
        out += String.fromCharCode(cp)
        i += 2
        continue
      }

      // 3-byte
      if (b0 >= 0xe0 && b0 <= 0xef) {
        if (i + 2 >= bytes.length) {
          out += "\ufffd"
          break
        }
        const b1 = bytes[i + 1] & 0xff
        const b2 = bytes[i + 2] & 0xff
        const validCont = (b1 & 0xc0) === 0x80 && (b2 & 0xc0) === 0x80
        const notOverlong = !(b0 === 0xe0 && b1 < 0xa0)
        const notSurrogate = !(b0 === 0xed && b1 >= 0xa0)
        if (!validCont || !notOverlong || !notSurrogate) {
          out += "\ufffd"
          i += 1
          continue
        }
        const cp = ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f)
        out += String.fromCharCode(cp)
        i += 3
        continue
      }

      // 4-byte
      if (b0 >= 0xf0 && b0 <= 0xf4) {
        if (i + 3 >= bytes.length) {
          out += "\ufffd"
          break
        }
        const b1 = bytes[i + 1] & 0xff
        const b2 = bytes[i + 2] & 0xff
        const b3 = bytes[i + 3] & 0xff
        const validCont = (b1 & 0xc0) === 0x80 && (b2 & 0xc0) === 0x80 && (b3 & 0xc0) === 0x80
        const notOverlong = !(b0 === 0xf0 && b1 < 0x90)
        const notTooHigh = !(b0 === 0xf4 && b1 > 0x8f)
        if (!validCont || !notOverlong || !notTooHigh) {
          out += "\ufffd"
          i += 1
          continue
        }
        const cp =
          ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)
        const n = cp - 0x10000
        out += String.fromCharCode(0xd800 + ((n >> 10) & 0x3ff), 0xdc00 + (n & 0x3ff))
        i += 4
        continue
      }

      out += "\ufffd"
      i += 1
    }
    return out
  }

  function tryParseCredentialJSON(ctx, text) {
    if (!text) return null
    const parsed = ctx.util.tryParseJson(text)
    if (parsed) return parsed

    // Some macOS keychain items are returned by `security ... -w` as hex-encoded UTF-8 bytes.
    // Example prefix: "7b0a" ( "{\\n" ).
    // Support both plain hex and "0x..." forms.
    let hex = String(text).trim()
    if (hex.startsWith("0x") || hex.startsWith("0X")) hex = hex.slice(2)
    if (!hex || hex.length % 2 !== 0) return null
    if (!/^[0-9a-fA-F]+$/.test(hex)) return null
    try {
      const bytes = []
      for (let i = 0; i < hex.length; i += 2) {
        bytes.push(parseInt(hex.slice(i, i + 2), 16))
      }
      const decoded = utf8DecodeBytes(bytes)
      const decodedParsed = ctx.util.tryParseJson(decoded)
      if (decodedParsed) return decodedParsed
    } catch {}

    return null
  }

  function readEnvText(ctx, name) {
    try {
      const value = ctx.host.env.get(name)
      if (value === null || value === undefined) return null
      const text = String(value).trim()
      return text || null
    } catch {
      return null
    }
  }

  function readEnvFlag(ctx, name) {
    const value = readEnvText(ctx, name)
    if (!value) return false
    const lower = value.toLowerCase()
    return lower !== "0" && lower !== "false" && lower !== "no" && lower !== "off"
  }

  function getClaudeHomePath(ctx) {
    return readEnvText(ctx, "CLAUDE_CONFIG_DIR") || DEFAULT_CLAUDE_HOME
  }

  function getClaudeHomeOverride(ctx) {
    return readEnvText(ctx, "CLAUDE_CONFIG_DIR")
  }

  function getClaudeCredentialsPath(ctx) {
    return getClaudeHomePath(ctx) + "/" + CRED_FILE_NAME
  }

  // An extra account's login sits in this app's own folder (src-tauri/src/accounts.rs): the app renews it.
  // Any other login, WSL's too, is Claude Code's to renew. Its refresh tokens are single-use, so a renewal
  // from here can sign Claude Code out (upstream #1417, anthropics/claude-code#113803).
  function ownsLogin(ctx) {
    const normalized = (path) => String(path || "").replace(/\\/g, "/").toLowerCase()
    return normalized(getClaudeHomeOverride(ctx)).startsWith(normalized(ctx.app.appDataDir) + "/accounts/")
  }

  function getOauthConfig(ctx) {
    let baseApiUrl = PROD_BASE_API_URL
    let refreshUrl = PROD_REFRESH_URL
    let clientId = PROD_CLIENT_ID
    let oauthFileSuffix = ""

    const isAntUser = readEnvText(ctx, "USER_TYPE") === "ant"
    if (isAntUser && readEnvFlag(ctx, "USE_LOCAL_OAUTH")) {
      const localApiBase = readEnvText(ctx, "CLAUDE_LOCAL_OAUTH_API_BASE")
      baseApiUrl = (localApiBase || "http://localhost:8000").replace(/\/+$/, "")
      refreshUrl = baseApiUrl + "/v1/oauth/token"
      clientId = NON_PROD_CLIENT_ID
      oauthFileSuffix = "-local-oauth"
    } else if (isAntUser && readEnvFlag(ctx, "USE_STAGING_OAUTH")) {
      baseApiUrl = "https://api-staging.anthropic.com"
      refreshUrl = "https://platform.staging.ant.dev/v1/oauth/token"
      clientId = NON_PROD_CLIENT_ID
      oauthFileSuffix = "-staging-oauth"
    }

    const customOauthBase = readEnvText(ctx, "CLAUDE_CODE_CUSTOM_OAUTH_URL")
    if (customOauthBase) {
      const base = customOauthBase.replace(/\/+$/, "")
      baseApiUrl = base
      refreshUrl = base + "/v1/oauth/token"
      oauthFileSuffix = "-custom-oauth"
    }

    const clientIdOverride = readEnvText(ctx, "CLAUDE_CODE_OAUTH_CLIENT_ID")
    if (clientIdOverride) {
      clientId = clientIdOverride
    }

    return {
      baseApiUrl: baseApiUrl,
      usageUrl: baseApiUrl + "/api/oauth/usage",
      // Claude Code's own reset-grants request: cedar_ember=1 opts in to the grants block (null
      // without it, upstream #1290); see resolveResetGrants for how often it's sent.
      grantsUrl: baseApiUrl + "/api/oauth/usage?cedar_ember=1&skip_spend=1",
      profileUrl: baseApiUrl + "/api/oauth/profile",
      refreshUrl: refreshUrl,
      clientId: clientId,
      oauthFileSuffix: oauthFileSuffix,
    }
  }

  function buildClaudeBaseKeychainService(ctx) {
    return KEYCHAIN_SERVICE_PREFIX + getOauthConfig(ctx).oauthFileSuffix + "-credentials"
  }

  function computeKeychainHashSuffix(ctx) {
    // Mirrors upstream Claude Code (decompiled from the binary):
    //   const suffix = !process.env.CLAUDE_CONFIG_DIR
    //     ? ""
    //     : "-" + sha256(CLAUDE_CONFIG_DIR.normalize("NFC")).slice(0, 8)
    // The hash is ONLY appended when CLAUDE_CONFIG_DIR is explicitly set;
    // when unset, upstream uses the legacy unhashed service name.
    const explicitConfigDir = readEnvText(ctx, "CLAUDE_CONFIG_DIR")
    if (!explicitConfigDir) return null
    const sha256Hex = ctx.host && ctx.host.crypto && ctx.host.crypto.sha256Hex
    if (typeof sha256Hex !== "function") return null
    // Match upstream's `.normalize("NFC")` exactly.
    const normalized =
      typeof explicitConfigDir.normalize === "function"
        ? explicitConfigDir.normalize("NFC")
        : explicitConfigDir
    const digest = sha256Hex(normalized)
    if (typeof digest !== "string" || digest.length < 8) return null
    return digest.slice(0, 8)
  }

  function getClaudeKeychainServiceCandidates(ctx) {
    const base = buildClaudeBaseKeychainService(ctx)
    const candidates = []
    const hash = computeKeychainHashSuffix(ctx)
    if (hash) candidates.push(base + "-" + hash)  // hashed (CLAUDE_CONFIG_DIR set)
    candidates.push(base)                          // legacy / default
    return candidates
  }

  function readKeychainCredentialText(ctx, service) {
    const keychain = ctx.host.keychain
    if (!keychain) return null

    if (typeof keychain.readGenericPasswordForCurrentUser === "function") {
      try {
        const value = keychain.readGenericPasswordForCurrentUser(service)
        if (value) {
          return { value, source: "keychain-current-user" }
        }
      } catch (e) {
        ctx.host.log.info("current-user keychain read failed, trying legacy lookup: " + String(e))
      }
    }

    if (typeof keychain.readGenericPassword !== "function") return null

    try {
      const value = keychain.readGenericPassword(service)
      if (value) {
        return { value, source: "keychain-legacy" }
      }
    } catch (e) {
      ctx.host.log.info("keychain read failed (may not exist): " + String(e))
    }

    return null
  }

  function loadFileCredentials(ctx) {
    const credFile = getClaudeCredentialsPath(ctx)
    if (ctx.host.fs.exists(credFile)) {
      try {
        const text = ctx.host.fs.readText(credFile)
        const parsed = tryParseCredentialJSON(ctx, text)
        if (parsed) {
          const oauth = parsed.claudeAiOauth
          if (oauth && oauth.accessToken) {
            ctx.host.log.info("credentials loaded from file")
            return { oauth, source: "file", fullData: parsed }
          }
        }
        ctx.host.log.warn("credentials file exists but no valid oauth data")
      } catch (e) {
        ctx.host.log.warn("credentials file read failed: " + String(e))
      }
    }

    return null
  }

  function loadKeychainCredentials(ctx) {
    // Iterate hashed-then-legacy service names.
    for (const service of getClaudeKeychainServiceCandidates(ctx)) {
      const keychainResult = readKeychainCredentialText(ctx, service)
      if (keychainResult && keychainResult.value) {
        const parsed = tryParseCredentialJSON(ctx, keychainResult.value)
        if (parsed) {
          const oauth = parsed.claudeAiOauth
          if (oauth && oauth.accessToken) {
            ctx.host.log.info("credentials loaded from keychain (service=" + service + ")")
            return { oauth, source: keychainResult.source, fullData: parsed }
          }
        }
        ctx.host.log.warn("keychain has data for " + service + " but no valid oauth")
        // Continue: a stale legacy entry shouldn't shadow a valid hashed one.
      }
    }

    return null
  }

  function loadStoredCredentials(ctx, suppressMissingWarn) {
    // Recent Claude Code versions keep the current macOS session in Keychain and
    // can leave a stale credentials file behind, so Keychain must win when valid —
    // and the file is not even read then (a stale file must not trigger refreshes).
    const keychainCredentials = loadKeychainCredentials(ctx)
    if (keychainCredentials) return keychainCredentials

    const fileCredentials = loadFileCredentials(ctx)
    if (fileCredentials) return fileCredentials

    if (!suppressMissingWarn) {
      ctx.host.log.warn("no credentials found")
    }
    return null
  }

  // The Claude app's own sign-in, for people without Claude Code's CLI login (host:
  // claude_desktop.rs, only on the usual card, null when its setting is off). Never refreshed or
  // written here: the app renews it, and a refresh would rotate its token and sign the app out.
  // Throws when the app's files exist but can't be read (mid-write, DPAPI): that is no lost sign-in.
  function loadDesktopCredentials(ctx) {
    const desktop = ctx.host.claudeDesktop
    if (!desktop || typeof desktop.readLogin !== "function") return null
    const login = ctx.util.tryParseJson(desktop.readLogin() || "")
    if (!login || typeof login.accessToken !== "string" || !login.accessToken.trim()) return null
    return {
      oauth: {
        accessToken: login.accessToken,
        expiresAt: login.expiresAt,
        subscriptionType: login.subscriptionType,
        rateLimitTier: login.rateLimitTier,
        scopes: ["user:profile"],
      },
      source: "desktop",
      account: typeof login.account === "string" && login.account ? login.account : null,
    }
  }

  // A newer token the app stored meanwhile (it renews its login while it runs), else null.
  function adoptDesktopLogin(ctx, creds) {
    let fresh = null
    try {
      fresh = loadDesktopCredentials(ctx)
    } catch (e) {
      ctx.host.log.warn("Claude app sign-in read failed: " + String(e))
    }
    if (!fresh || fresh.oauth.accessToken === creds.oauth.accessToken) return null
    if (needsRefresh(ctx, fresh.oauth, Date.now())) return null
    ctx.host.log.info("using the login the Claude app renewed meanwhile")
    Object.assign(creds, fresh)
    return fresh.oauth.accessToken
  }

  // Claude Code's account, from `.claude.json` or the login file. Null when neither names one.
  function cliAccountId(ctx, creds) {
    const fromJson = accountIdOf(readClaudeJson(ctx))
    if (fromJson) return fromJson
    const fromCreds = creds && creds.oauth && creds.oauth.accountUuid
    return typeof fromCreds === "string" && fromCreds.trim() ? fromCreds.trim() : null
  }

  // The Claude app's login, only when it is the same account as the expired Claude Code login.
  // A different account, an expired app login, or an unreadable one leaves the stale card alone.
  function desktopLoginForExpiredCli(ctx, creds, nowMs) {
    if (!ctx.host.claudeDesktop) return null
    const desktop = loadDesktopFallback(ctx)
    if (!desktop || desktop.problem || !desktop.oauth || !desktop.oauth.accessToken) return null
    if (needsRefresh(ctx, desktop.oauth, nowMs)) return null
    const cli = cliAccountId(ctx, creds)
    if (!cli || !desktop.account || cli !== desktop.account) return null
    return desktop
  }

  function loadDesktopFallback(ctx) {
    // The app's login is for Anthropic's own API: never sent to a custom, staging or local OAuth base.
    if (getOauthConfig(ctx).baseApiUrl !== PROD_BASE_API_URL) return null
    let desktop
    try {
      desktop = loadDesktopCredentials(ctx)
    } catch (e) {
      ctx.host.log.warn("Claude app sign-in read failed: " + String(e))
      // Grey and without a "run `claude`" fix, which couldn't help here.
      return { oauth: {}, source: "desktop", problem: DESKTOP_UNREADABLE }
    }
    if (!desktop) return null
    // Never refreshed here: an expired login waits for the app to renew it.
    if (needsRefresh(ctx, desktop.oauth, Date.now())) desktop.problem = DESKTOP_SESSION_EXPIRED
    else ctx.host.log.info("credentials loaded from the Claude app")
    return desktop
  }

  function loadCredentials(ctx) {
    const envAccessToken = readEnvText(ctx, "CLAUDE_CODE_OAUTH_TOKEN")
    if (!envAccessToken) {
      return loadStoredCredentials(ctx, false) || loadDesktopFallback(ctx)
    }

    // CLAUDE_CODE_OAUTH_TOKEN is inference-only (typically a `claude setup-token` token) and
    // cannot read the usage endpoint. It also reaches us when merely ambiently exported, so it
    // must not shadow a stored profile-scoped login that CAN fetch live usage. Every stored
    // candidate is considered: a profile-scoped file login must not be shadowed by a
    // scope-less keychain entry, so the file is consulted when the keychain candidate
    // cannot fetch live usage (upstream #865).
    const keychainCredentials = loadKeychainCredentials(ctx)
    if (hasProfileScope(keychainCredentials)) {
      ctx.host.log.info("preferring stored profile-scoped login over CLAUDE_CODE_OAUTH_TOKEN")
      return keychainCredentials
    }
    const fileCredentials = loadFileCredentials(ctx)
    if (hasProfileScope(fileCredentials)) {
      ctx.host.log.info("preferring stored profile-scoped login over CLAUDE_CODE_OAUTH_TOKEN")
      return fileCredentials
    }
    // The app's login reads usage; the inference-only token can't. One that can't be used now
    // leaves the token's card (local spend, the plan) as it was.
    const desktop = loadDesktopFallback(ctx)
    if (desktop && !desktop.problem) return desktop
    const stored = keychainCredentials || fileCredentials

    const oauth = stored && stored.oauth ? Object.assign({}, stored.oauth) : {}
    oauth.accessToken = envAccessToken
    return {
      oauth: oauth,
      source: stored ? stored.source : null,
      fullData: stored ? stored.fullData : null,
      inferenceOnly: true,
    }
  }

  function hasProfileScope(creds) {
    if (!creds || creds.inferenceOnly) {
      return false
    }
    const scopes = creds.oauth && creds.oauth.scopes
    if (Array.isArray(scopes) && scopes.length > 0) {
      return scopes.indexOf("user:profile") !== -1
    }
    return true
  }

  // The fingerprint is written to live-plan.json, so without a hash there is none (null):
  // the raw token pair must never reach disk.
  function credentialFingerprint(ctx, creds) {
    const oauth = (creds && creds.oauth) || {}
    const raw = String(oauth.accessToken || "") + "\n" + String(oauth.refreshToken || "")
    const sha256Hex = ctx.host && ctx.host.crypto && ctx.host.crypto.sha256Hex
    if (typeof sha256Hex !== "function") return null
    try {
      return sha256Hex(raw)
    } catch (e) {
      ctx.host.log.error("credential fingerprint hashing failed: " + String(e))
      return null
    }
  }

  function saveCredentials(ctx, fullData) {
    try {
      ctx.host.fs.writeText(getClaudeCredentialsPath(ctx), JSON.stringify(fullData))
    } catch (e) {
      ctx.host.log.error("Failed to write Claude credentials file: " + String(e))
    }
  }

  function needsRefresh(ctx, oauth, nowMs) {
    return ctx.util.needsRefreshByExpiry({
      nowMs,
      expiresAtMs: oauth.expiresAt,
      bufferMs: REFRESH_BUFFER_MS,
    })
  }

  // A newer login than ours that Claude Code stored meanwhile: taken over (creds updated in place)
  // instead of refreshing. Null when the stored login is ours, missing, expired too, or can't read
  // live usage. Only creds' own store is reread: with CLAUDE_CODE_OAUTH_TOKEN set, loadCredentials
  // may have passed over a scope-less keychain entry for the file.
  function adoptStoredLogin(ctx, creds) {
    const stored = creds.source === "file" ? loadFileCredentials(ctx) : loadKeychainCredentials(ctx)
    const oauth = stored && stored.oauth
    if (!oauth || !oauth.accessToken || oauth.accessToken === creds.oauth.accessToken) return null
    if (!hasProfileScope(stored) || needsRefresh(ctx, oauth, Date.now())) return null
    ctx.host.log.info("using the login Claude Code renewed meanwhile")
    Object.assign(creds, stored)
    return oauth.accessToken
  }

  // An expired login of Claude Code's that Claude Code hasn't renewed, not even when asked to (host:
  // claude_code.rs). It does when it next runs.
  function waitsForClaudeCode(ctx, creds, nowMs) {
    const oauth = creds.oauth
    if (creds.source === "desktop" || ownsLogin(ctx) || !oauth.expiresAt || !needsRefresh(ctx, oauth, nowMs)) return false
    // It can't either once the sign-in itself has ended, about 30 days after it was made.
    // The Claude app's login can still read usage then, when it is the same account.
    if (oauth.refreshTokenExpiresAt <= nowMs) {
      if (desktopLoginForExpiredCli(ctx, creds, nowMs)) return true
      throw "Session expired. Run `claude` to log in again."
    }
    // The host asks it only while Anthropic's own server answers quickly, which says nothing about a custom one.
    const claudeCode = getOauthConfig(ctx).baseApiUrl === PROD_BASE_API_URL && ctx.host.claudeCode
    return !(claudeCode && claudeCode.renewLogin() && adoptStoredLogin(ctx, creds))
  }

  function refreshToken(ctx, creds) {
    if (creds.source === "desktop") return adoptDesktopLogin(ctx, creds)
    const adopted = adoptStoredLogin(ctx, creds)
    if (adopted) return adopted
    if (creds.source !== "file" || !ownsLogin(ctx)) return null
    const { oauth, fullData } = creds
    if (!oauth.refreshToken) {
      ctx.host.log.warn("refresh skipped: no refresh token")
      return null
    }

    const oauthConfig = getOauthConfig(ctx)
    ctx.host.log.info("attempting token refresh")
    try {
      const resp = ctx.util.request({
        method: "POST",
        url: oauthConfig.refreshUrl,
        headers: { "Content-Type": "application/json" },
        bodyText: JSON.stringify({
          grant_type: "refresh_token",
          refresh_token: oauth.refreshToken,
          client_id: oauthConfig.clientId,
        }),
        timeoutMs: 15000,
      })

      if (resp.status === 400 || resp.status === 401) {
        let errorCode = null
        const body = ctx.util.tryParseJson(resp.bodyText)
        if (body) errorCode = body.error || body.error_description
        ctx.host.log.error("refresh failed: status=" + resp.status + " error=" + String(errorCode))
        if (errorCode === "invalid_grant") {
          // Claude Code may have used this refresh token first; then its new login is stored.
          const renewed = adoptStoredLogin(ctx, creds)
          if (renewed) return renewed
          throw "Session expired. Run `claude` to log in again."
        }
        throw "Token expired. Run `claude` to log in again."
      }
      if (resp.status < 200 || resp.status >= 300) {
        ctx.host.log.warn("refresh returned unexpected status: " + resp.status)
        return null
      }

      const body = ctx.util.tryParseJson(resp.bodyText)
      if (!body) {
        ctx.host.log.warn("refresh response not valid JSON")
        return null
      }
      const newAccessToken = body.access_token
      if (!newAccessToken) {
        ctx.host.log.warn("refresh response missing access_token")
        return null
      }

      // Update oauth credentials
      oauth.accessToken = newAccessToken
      if (body.refresh_token) oauth.refreshToken = body.refresh_token
      if (typeof body.expires_in === "number") {
        oauth.expiresAt = Date.now() + body.expires_in * 1000
      }
      // Claude Code asks for every permission listed here when it renews: one the login lacks fails it.
      if (typeof body.scope === "string" && body.scope.trim()) oauth.scopes = body.scope.trim().split(/\s+/)

      fullData.claudeAiOauth = oauth
      saveCredentials(ctx, fullData)

      ctx.host.log.info("refresh succeeded, new token expires in " + (body.expires_in || "unknown") + "s")
      return newAccessToken
    } catch (e) {
      if (typeof e === "string") throw e
      ctx.host.log.error("refresh exception: " + String(e))
      return null
    }
  }

  function fetchUsage(ctx, accessToken, url) {
    const oauthConfig = getOauthConfig(ctx)
    return ctx.util.request({
      method: "GET",
      url: url || oauthConfig.usageUrl,
      headers: {
        Authorization: "Bearer " + accessToken.trim(),
        Accept: "application/json",
        "Content-Type": "application/json",
        "anthropic-beta": "oauth-2025-04-20",
        // Claude Code's own UA format: Anthropic gates reset-grant eligibility by client surface,
        // and the old `claude-code/2.1.69` came back `ineligible_reason: "surface"` (upstream #1290).
        "User-Agent": "claude-cli/2.1.294 (external, cli)",
      },
      timeoutMs: 10000,
    })
  }

  // Anthropic renamed the Max tiers on 2026-10-30: Max 5x is "Max" and Max 20x is "Ultra". Logins and
  // the API still call both `max`, told apart by `default_claude_max_5x` / `default_claude_max_20x`.
  function formatPlan(ctx, subscriptionType, rateLimitTier) {
    const basePlan = subscriptionType ? ctx.fmt.planLabel(subscriptionType) : ""
    if (!basePlan) return null
    const tierMatch = String(rateLimitTier || "").match(/(\d+)x/)
    if (basePlan === "Max") return tierMatch && tierMatch[1] === "20" ? "Ultra" : "Max"
    return tierMatch ? basePlan + " " + tierMatch[1] + "x" : basePlan
  }

  // The profile's own name for the plan ("Ultra"), when it can be shown as a badge.
  function planDisplayName(value) {
    const name = typeof value === "string" ? value.trim() : ""
    return name && name.length <= 40 && !/[\u0000-\u001f\u007f-\u009f]/.test(name) ? name : null
  }

  // Claude Code stamps subscriptionType/rateLimitTier into the login at sign-in and never updates
  // them, so a Max -> Ultra upgrade kept the stale badge until re-login (upstream #1258). Read the
  // live plan from /api/oauth/profile at most once per token pair (failures included), only after a
  // successful usage fetch. A failure keeps the stored plan and never touches the usage lines.
  // The host runs every probe in a fresh runtime, so the result lives in pluginDataDir, not memory.
  const PLAN_NAMES = 2
  function livePlanPath(ctx) {
    return ctx.app.pluginDataDir + "/live-plan.json"
  }

  function loadLivePlan(ctx) {
    const path = livePlanPath(ctx)
    try {
      if (!ctx.host.fs.exists(path)) return null
      const data = ctx.util.tryParseJson(ctx.host.fs.readText(path))
      return data && typeof data.fingerprint === "string" ? data : null
    } catch (e) {
      ctx.host.log.warn("live plan cache read failed: " + String(e))
      return null
    }
  }

  // Returns the plan for this token pair, or null when unknown (lookup failed or not yet done).
  // A plan kept before the tiers were renamed (no `names`) says "Max 20x": looked up again.
  function resolveLivePlan(ctx, creds, fingerprint, usageFetched) {
    if (!fingerprint) return null
    const cached = loadLivePlan(ctx)
    if (cached && cached.fingerprint === fingerprint && cached.names === PLAN_NAMES) return cached.plan
    if (!usageFetched) return null
    const livePlan = { fingerprint: fingerprint, plan: lookupLivePlan(ctx, creds), names: PLAN_NAMES }
    try {
      ctx.host.fs.writeText(livePlanPath(ctx), JSON.stringify(livePlan))
    } catch (e) {
      ctx.host.log.warn("live plan cache write failed: " + String(e))
    }
    return livePlan.plan
  }

  function lookupLivePlan(ctx, creds) {
    let body = null
    try {
      const resp = ctx.util.request({
        method: "GET",
        url: getOauthConfig(ctx).profileUrl,
        headers: {
          Authorization: "Bearer " + creds.oauth.accessToken.trim(),
          Accept: "application/json",
          "anthropic-beta": "oauth-2025-04-20",
        },
        timeoutMs: 10000,
      })
      if (resp.status >= 200 && resp.status < 300) body = ctx.util.tryParseJson(resp.bodyText)
      if (!body) ctx.host.log.warn("live plan lookup failed (status=" + resp.status + "); showing stored plan")
    } catch (e) {
      ctx.host.log.warn("live plan lookup failed: " + String(e) + "; showing stored plan")
    }
    const org = body && body.organization
    if (!org || typeof org !== "object") return null
    // Anthropic's own name for the plan, which Claude Code shows too: right through the next rename.
    const name = planDisplayName(org.plan_display_name)
    if (name) return name
    // organization_type arrives as `claude_max` / `claude_pro`; omitted fields fall back to the login.
    const orgType = typeof org.organization_type === "string" ? org.organization_type.replace(/^claude_/, "") : null
    return formatPlan(
      ctx,
      orgType || creds.oauth.subscriptionType,
      org.rate_limit_tier || creds.oauth.rateLimitTier
    )
  }

  // Claude Code reads plain /api/oauth/usage and asks for reset grants only now and then; sending
  // the grants request on every refresh drew 429s with a ~50 min Retry-After (upstream #1367), and
  // Anthropic limits this variant hard. So an eligible account is asked at most hourly, as is one at
  // a limit (when Claude Code looks for a reset to offer); any other account once a day. A failed
  // check keeps the last answer until the next one. Grants past their deadline still drop off, when
  // the row is built.
  const RESET_GRANTS_INTERVAL_MS = 60 * 60 * 1000
  const NO_GRANTS_INTERVAL_MS = 24 * 60 * 60 * 1000

  function resetGrantsPath(ctx) {
    return ctx.app.pluginDataDir + "/reset-grants.json"
  }

  // The answer is kept per account; without `.claude.json`'s account id, per token pair (a new pair
  // asks again). Unable to tell logins apart, it could show another login's grants: skipped then.
  // `appAccount`: the Claude app's login is in use; `.claude.json` may then name another account.
  // `held`: a 429 is being waited out, or a renewed login, so only the kept answer counts and no try is noted.
  function resolveResetGrants(ctx, accessToken, fingerprint, atLimit, appAccount, held, credsAccount) {
    const path = resetGrantsPath(ctx)
    let account
    let claudeJson
    try {
      claudeJson = appAccount ? null : readClaudeJson(ctx)
      account = appAccount || accountIdOf(claudeJson) || credsAccount || (fingerprint ? "login:" + fingerprint : null)
    } catch (e) {
      ctx.host.log.warn("reset grants skipped: account lookup failed: " + String(e))
      return null
    }
    if (!account) {
      ctx.host.log.warn("reset grants skipped: can't tell this login from others")
      return null
    }
    let cached = null
    try {
      const data = ctx.host.fs.exists(path) ? ctx.util.tryParseJson(ctx.host.fs.readText(path)) : null
      if (data && typeof data.checkedAt === "number" && data.account === account) cached = data
    } catch (e) {
      ctx.host.log.warn("reset grants cache read failed: " + String(e))
    }
    if (held) return cached ? cached.block : null
    const nowMs = Date.now()
    const eligible = !!(cached && cached.block && cached.block.eligible === true)
    // Claude Code asks for grants itself when it starts and notes in `.claude.json` whether the
    // account holds an unused reset. A note newer than a kept "none" means grants came since (a
    // model launch hands them out): a day's wait would show "0 available" beside them. Newer than
    // the answer, not the last try: a failed check leaves the note standing, for the next hour's.
    // A file kept by a version before `answeredAt` only has the last try's time: never answered.
    const seen = claudeJson && claudeJson.unusedLimitResetStatusCache
    let answeredAt = cached && typeof cached.answeredAt === "number" ? cached.answeredAt : 0
    const arrived = !!(cached && seen && seen.holdsUnusedReset === true && seen.accountUuid === account &&
      typeof seen.checkedAt === "number" && seen.checkedAt > answeredAt && seen.checkedAt <= nowMs)
    const interval = eligible || atLimit || arrived ? RESET_GRANTS_INTERVAL_MS : NO_GRANTS_INTERVAL_MS
    if (cached && nowMs - cached.checkedAt < interval) return cached.block

    let block = cached ? cached.block : null
    try {
      // Shares the plain poll's 429 gate (the host's gate ignores the query): Anthropic's penalty
      // covers the whole account, so after a 429 here nothing more goes out until it passes.
      const resp = fetchUsage(ctx, accessToken, getOauthConfig(ctx).grantsUrl)
      const data = resp.status >= 200 && resp.status < 300 ? ctx.util.tryParseJson(resp.bodyText) : null
      if (data) {
        block = data.cedar_ember ?? null
        answeredAt = nowMs
      } else ctx.host.log.warn("reset grants check failed (status=" + resp.status + "); keeping the last answer")
    } catch (e) {
      ctx.host.log.warn("reset grants check failed: " + String(e) + "; keeping the last answer")
    }
    try {
      ctx.host.fs.writeText(path, JSON.stringify({ account: account, checkedAt: nowMs, answeredAt: answeredAt, block: block }))
    } catch (e) {
      ctx.host.log.warn("reset grants cache write failed: " + String(e))
    }
    return block
  }

  // Claude Code's status line, posted by the app's bridge (src-tauri/src/claude_statusline.rs),
  // carries the 5-hour and weekly windows from Claude Code's own API answers. For 30 minutes after a
  // post the usage endpoint (about 30 reads an hour per account, shared with Claude Code) is read at
  // most every 30 minutes, for the rows the status line lacks (model limits, extra usage). Past
  // 5 minutes the card says how old the numbers are.
  const STATUS_LINE_FRESH_MS = 5 * 60 * 1000
  const LIVE_API_INTERVAL_MS = 30 * 60 * 1000
  // Fewest minutes between two reads of the endpoint, whatever asks (an app restart or update, the
  // panel opening, a manual refresh): Anthropic answers a read over its budget with a 1-hour wait.
  const MIN_READ_GAP_MS = 10 * 60 * 1000
  // An answer younger than this stands in for a 429's message: one 1-hour wait passes without it.
  const QUIET_429_MS = 90 * 60 * 1000

  function liveWindow(w) {
    return w && typeof w.usedPercent === "number" && typeof w.resetsAtMs === "number" ? w : null
  }

  // The status line carries no account, so one posted before this probe first saw the current
  // login may be another account's: only a snapshot captured since then counts.
  function accountSince(ctx, account, nowMs) {
    const path = ctx.app.pluginDataDir + "/account-seen.json"
    try {
      const saved = ctx.host.fs.exists(path) ? ctx.util.tryParseJson(ctx.host.fs.readText(path)) : null
      if (saved && saved.account === account && typeof saved.since === "number") return saved.since
      ctx.host.fs.writeText(path, JSON.stringify({ account: account, since: nowMs }))
    } catch (e) {
      ctx.host.log.warn("account change check failed: " + String(e))
    }
    return nowMs
  }

  // When Claude Code's status line last posted, fresh or not (0 when it never did).
  function statusLineCapturedAt(ctx) {
    const path = ctx.app.pluginDataDir + "/statusline.json"
    try {
      const saved = ctx.host.fs.exists(path) ? ctx.util.tryParseJson(ctx.host.fs.readText(path)) : null
      return saved && typeof saved.capturedAt === "number" ? saved.capturedAt : 0
    } catch (e) {
      return 0
    }
  }

  function loadLiveLimits(ctx, nowMs, since) {
    const path = ctx.app.pluginDataDir + "/statusline.json"
    try {
      if (!ctx.host.fs.exists(path)) return null
      const saved = ctx.util.tryParseJson(ctx.host.fs.readText(path))
      if (!saved || typeof saved.capturedAt !== "number" || saved.capturedAt < since) return null
      if (nowMs - saved.capturedAt < -60 * 1000) return null
      const fiveHour = liveWindow(saved.fiveHour)
      const sevenDay = liveWindow(saved.sevenDay)
      return fiveHour || sevenDay ? { fiveHour: fiveHour, sevenDay: sevenDay, at: saved.capturedAt } : null
    } catch (e) {
      ctx.host.log.warn("status line snapshot read failed: " + String(e))
      return null
    }
  }

  // The last usage answer is kept per account (per token pair without an account id), so a
  // status line is never laid over another login's model limits.
  function usageAccount(ctx, creds) {
    try {
      const key = creds.source === "desktop" ? creds.account : cliAccountId(ctx, creds)
      if (key) return key
    } catch (e) {
      ctx.host.log.warn("usage cache: account lookup failed: " + String(e))
    }
    const fingerprint = credentialFingerprint(ctx, creds)
    return fingerprint ? "login:" + fingerprint : null
  }

  function loadLastUsage(ctx, account) {
    const path = ctx.app.pluginDataDir + "/last-usage.json"
    if (!account || !ctx.host.fs.exists(path)) return null
    try {
      const saved = ctx.util.tryParseJson(ctx.host.fs.readText(path))
      const ok = saved && saved.account === account && typeof saved.at === "number"
      return ok && saved.data && typeof saved.data === "object" ? saved : null
    } catch (e) {
      ctx.host.log.warn("usage cache read failed: " + String(e))
      return null
    }
  }

  function saveLastUsage(ctx, account, nowMs, data) {
    if (!account) return
    try {
      const path = ctx.app.pluginDataDir + "/last-usage.json"
      ctx.host.fs.writeText(path, JSON.stringify({ account: account, at: nowMs, data: data }))
    } catch (e) {
      ctx.host.log.warn("usage cache write failed: " + String(e))
    }
  }

  // The last usage answer with the status line's windows laid over it. A window the status line
  // leaves out has reset (Claude Code drops a window once its reset time passes).
  function withLiveLimits(base, live, nowMs) {
    const data = Object.assign({}, base)
    const windows = [["five_hour", live.fiveHour], ["seven_day", live.sevenDay]]
    for (let i = 0; i < windows.length; i++) {
      const key = windows[i][0]
      const w = windows[i][1]
      if (w) {
        data[key] = Object.assign({}, base[key], {
          utilization: Math.round(w.usedPercent),
          resets_at: new Date(w.resetsAtMs).toISOString(),
        })
      } else if (base[key] && Date.parse(base[key].resets_at) <= nowMs) {
        data[key] = Object.assign({}, base[key], { utilization: 0, resets_at: null })
      }
    }
    return data
  }

  // The kept answer as it stands now: every window whose reset has passed since (the 5-hour and
  // weekly ones, the per-model ones, and `limits[]`) reads as reset.
  function withResetsPassed(base, nowMs) {
    const passed = (at) => typeof at === "string" && Date.parse(at) <= nowMs
    const data = Object.assign({}, base)
    for (const key of Object.keys(data)) {
      const w = data[key]
      if (w && typeof w.utilization === "number" && passed(w.resets_at)) {
        data[key] = Object.assign({}, w, { utilization: 0, resets_at: null })
      }
    }
    if (Array.isArray(data.limits)) {
      data.limits = data.limits.map((l) => (l && passed(l.resets_at) ? Object.assign({}, l, { percent: 0, resets_at: null }) : l))
    }
    return data
  }

  function parseRetryAfterSeconds(headers) {
    if (!headers) return null
    const raw = headers["retry-after"] ?? headers["Retry-After"]
    if (raw === undefined || raw === null) return null
    const str = String(raw).trim()
    if (!str) return null
    // Retry-After can be a delay-seconds or HTTP-date (RFC 7231).
    // 0 means "retry immediately" — return 0 as a valid value.
    const seconds = parseInt(str, 10)
    if (Number.isFinite(seconds) && seconds >= 0) return seconds
    const dateMs = Date.parse(str)
    if (Number.isFinite(dateMs)) {
      const delay = Math.ceil((dateMs - Date.now()) / 1000)
      return delay > 0 ? delay : 0
    }
    return null
  }

  function rateLimitedMessage(retryAfterSeconds) {
    if (retryAfterSeconds === null || retryAfterSeconds <= 0) {
      return "Rate limited by Anthropic, try again later"
    }
    return "Rate limited by Anthropic, retry in ~" + Math.ceil(retryAfterSeconds / 60) + "m"
  }

  function queryTokenUsage(ctx, homePath) {
    const since = new Date()
    // Inclusive range: today + previous 30 days = 31 calendar days.
    since.setDate(since.getDate() - 30)
    const y = since.getFullYear()
    const m = since.getMonth() + 1
    const d = since.getDate()
    const sinceStr = "" + y + (m < 10 ? "0" : "") + m + (d < 10 ? "0" : "") + d

    const queryOpts = { since: sinceStr }
    if (homePath) {
      queryOpts.homePath = homePath
    }

    const result = ctx.host.ccusage.query(queryOpts)
    if (!result || typeof result !== "object" || typeof result.status !== "string") {
      return { status: "runner_failed", data: null }
    }
    if (result.status !== "ok") {
      return { status: result.status, data: null }
    }
    if (!result.data || !Array.isArray(result.data.daily)) {
      return { status: "runner_failed", data: null }
    }
    return { status: "ok", data: result.data }
  }

  function fmtTokens(n) {
    const abs = Math.abs(n)
    const sign = n < 0 ? "-" : ""
    const units = [
      { threshold: 1e9, divisor: 1e9, suffix: "B" },
      { threshold: 1e6, divisor: 1e6, suffix: "M" },
      { threshold: 1e3, divisor: 1e3, suffix: "K" },
    ]
    for (let i = 0; i < units.length; i++) {
      const unit = units[i]
      if (abs >= unit.threshold) {
        const scaled = abs / unit.divisor
        const formatted = scaled >= 10
          ? Math.round(scaled).toString()
          : scaled.toFixed(1).replace(/\.0$/, "")
        return sign + formatted + unit.suffix
      }
    }
    return sign + Math.round(abs).toString()
  }

  function dayKeyFromDate(date) {
    const year = date.getFullYear()
    const month = date.getMonth() + 1
    const day = date.getDate()
    return year + "-" + (month < 10 ? "0" : "") + month + "-" + (day < 10 ? "0" : "") + day
  }

  function dayKeyFromUsageDate(rawDate) {
    if (typeof rawDate !== "string") return null
    const value = rawDate.trim()
    if (!value) return null

    const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (isoMatch) {
      return isoMatch[1] + "-" + isoMatch[2] + "-" + isoMatch[3]
    }

    const isoDatePrefixMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[Tt\s]|$)/)
    if (isoDatePrefixMatch) {
      return isoDatePrefixMatch[1] + "-" + isoDatePrefixMatch[2] + "-" + isoDatePrefixMatch[3]
    }

    const compactMatch = value.match(/^(\d{4})(\d{2})(\d{2})$/)
    if (compactMatch) {
      return compactMatch[1] + "-" + compactMatch[2] + "-" + compactMatch[3]
    }

    const ms = Date.parse(value)
    if (!Number.isFinite(ms)) return null
    return dayKeyFromDate(new Date(ms))
  }

  function usageCostUsd(day) {
    if (!day || typeof day !== "object") return null

    if (day.totalCost != null) {
      const totalCost = Number(day.totalCost)
      if (Number.isFinite(totalCost)) return totalCost
    }

    if (day.costUSD != null) {
      const costUSD = Number(day.costUSD)
      if (Number.isFinite(costUSD)) return costUSD
    }

    return null
  }

  function costAndTokensLabel(data, opts) {
    const includeZeroTokens = !!(opts && opts.includeZeroTokens)
    const parts = []
    if (data.costUSD != null) parts.push("$" + data.costUSD.toFixed(2))
    if (data.tokens > 0 || (includeZeroTokens && data.tokens === 0)) {
      parts.push(fmtTokens(data.tokens) + " tokens")
    }
    return parts.join(" \u00b7 ")
  }

  function modelTokenCount(modelUsage) {
    if (!modelUsage || typeof modelUsage !== "object") return 0
    const total = Number(modelUsage.totalTokens)
    if (Number.isFinite(total) && total > 0) return total

    const fields = [
      "inputTokens",
      "cachedInputTokens",
      "cacheCreationTokens",
      "cacheReadTokens",
      "outputTokens",
      "reasoningOutputTokens",
    ]
    let sum = 0
    for (let i = 0; i < fields.length; i++) {
      const n = Number(modelUsage[fields[i]])
      if (Number.isFinite(n) && n > 0) sum += n
    }
    return sum
  }

  function collectModelUsage(daily) {
    const totals = {}
    let totalTokens = 0
    for (let i = 0; i < daily.length; i++) {
      const day = daily[i]
      const models = day && day.models
      if (models && typeof models === "object") {
        const names = Object.keys(models)
        for (let j = 0; j < names.length; j++) {
          const name = names[j]
          const tokens = modelTokenCount(models[name])
          if (tokens <= 0) continue
          totals[name] = (totals[name] || 0) + tokens
          totalTokens += tokens
        }
      }

      const breakdowns = day && day.modelBreakdowns
      if (Array.isArray(breakdowns)) {
        for (let j = 0; j < breakdowns.length; j++) {
          const breakdown = breakdowns[j]
          const name = String(
            (breakdown && (breakdown.modelName || breakdown.name || breakdown.model)) || ""
          ).trim()
          if (!name) continue
          const tokens = modelTokenCount(breakdown)
          if (tokens <= 0) continue
          totals[name] = (totals[name] || 0) + tokens
          totalTokens += tokens
        }
      }
    }

    if (totalTokens <= 0) return []
    return Object.keys(totals)
      .map((name) => ({ name, tokens: totals[name], percent: (totals[name] / totalTokens) * 100 }))
      .sort((a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name))
  }

  function percentLabel(value) {
    if (value > 0 && value < 0.1) return "<0.1%"
    const rounded = Math.round(value * 10) / 10
    return (rounded % 1 === 0 ? String(Math.round(rounded)) : String(rounded)) + "%"
  }

  function pushModelUsageLines(lines, ctx, daily) {
    const models = collectModelUsage(daily)
    for (let i = 0; i < models.length; i++) {
      const model = models[i]
      lines.push(ctx.line.text({
        label: model.name,
        value: percentLabel(model.percent),
      }))
    }
  }

  function usageDayLabel(rawDate) {
    const key = dayKeyFromUsageDate(rawDate)
    if (!key) return String(rawDate || "").slice(0, 10) || "Usage"
    const month = Number(key.slice(5, 7))
    const day = Number(key.slice(8, 10))
    return month + "/" + day
  }

  function collectUsageChartPoints(daily) {
    const points = []
    for (let i = 0; i < daily.length; i++) {
      const day = daily[i]
      const tokens = Number(day && day.totalTokens)
      if (!Number.isFinite(tokens) || tokens < 0) continue
      const key = dayKeyFromUsageDate(day.date)
      if (!key) continue
      points.push({
        key: key,
        label: usageDayLabel(day.date),
        value: tokens,
        valueLabel: fmtTokens(tokens) + " tokens",
      })
    }
    return points
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-31)
      .map((point) => ({
        label: point.label,
        value: point.value,
        valueLabel: point.valueLabel,
      }))
  }

  function pushUsageChartLine(lines, ctx, daily) {
    const points = collectUsageChartPoints(daily)
    if (points.length === 0) return
    lines.push(ctx.line.barChart({
      label: "Usage Trend",
      points: points,
      note: "Estimated from local Claude logs at API rates.",
      color: "#DE7356",
    }))
  }

  function pushDayUsageLine(lines, ctx, label, dayEntry) {
    if (!dayEntry) {
      // ccusage omits days it hasn't reported (idle, or lagging a CLI format change), so an
      // absent day is unknown — render "No data" instead of a fabricated "$0.00 · 0 tokens"
      // that would contradict a live session meter. A present all-zero entry stays a real,
      // measured "$0.00 · 0 tokens".
      lines.push(ctx.line.text({ label: label, value: "No data" }))
      return
    }

    const tokens = Number(dayEntry.totalTokens) || 0
    const cost = usageCostUsd(dayEntry)
    if (tokens > 0) {
      lines.push(ctx.line.text({
        label: label,
        value: costAndTokensLabel({ tokens: tokens, costUSD: cost })
      }))
      return
    }

    lines.push(ctx.line.text({
      label: label,
      value: costAndTokensLabel({ tokens: 0, costUSD: 0 }, { includeZeroTokens: true })
    }))
  }

  // The API may serialize numbers as numeric strings — accept both, like upstream's
  // ProviderParse.number.
  function parseNumber(value) {
    if (typeof value === "number") return Number.isFinite(value) ? value : null
    if (typeof value !== "string" || value.trim() === "") return null
    const parsed = Number(value.trim())
    return Number.isFinite(parsed) ? parsed : null
  }

  // What a grant resets, named as Claude Code names it. A Fable reset (`gives_back_weekly`) clears
  // the Fable limit and gives the weekly limit back only what Fable used: beside a weekly reset it
  // mustn't read as one. A grant that doesn't say what it clears has no kind.
  function resetKind(grant) {
    if (grant.gives_back_weekly === true) return "fable"
    if (grant.type === "session" || grant.type === "weekly" || grant.type === "full") return grant.type
    const clears = Array.isArray(grant.clears) ? grant.clears : []
    if (clears.length === 0) return undefined
    const session = clears.includes("five_hour")
    const other = clears.some((limit) => limit !== "five_hour")
    return session && !other ? "session" : other && !session ? "weekly" : "full"
  }

  // Anthropic's one-off usage-limit reset grants (`cedar_ember`, e.g. a model-launch reset for
  // Pro/Max), read-only like Codex's Rate Limit Resets row (upstream #1290). Grants past their
  // `ends_at` deadline or with no resets left are skipped; an ineligible account reads
  // "0 available"; a missing/null block (plans outside the program) emits no row.
  function pushResetGrantsLine(lines, ctx, block) {
    if (!block || typeof block !== "object") return
    let count = 0
    const inventory = []
    if (block.eligible === true && Array.isArray(block.grants)) {
      const nowMs = Date.now()
      for (const grant of block.grants) {
        const left = grant ? parseNumber(grant.resets_left) : null
        if (left === null || left < 1 || grant.paused === true || grant.usable_now === false) continue
        const endsAtMs = ctx.util.parseDateMs(ctx.util.toIso(grant.ends_at))
        if (endsAtMs !== null && endsAtMs <= nowMs) continue
        count += Math.floor(left)
        inventory.push({
          count: Math.floor(left),
          expiresAt: ctx.util.toIso(grant.ends_at) || undefined,
          kind: resetKind(grant),
        })
      }
    }
    lines.push(ctx.line.text({ label: "Rate Limit Resets", value: count + " available", resetCredits: inventory }))
  }

  // A model-scoped weekly limit from the `limits` array — `kind: "weekly_scoped"` with
  // `scope.model.display_name` naming the model (e.g. "Fable"). Anthropic moved the per-model
  // weekly windows off the legacy top-level `seven_day_<model>` keys (which now come back null)
  // and into this array, so each scoped row is read by display name. `percent` is 0-100.
  // A versioned name ("Sonnet 5.5") counts as the family ("Sonnet").
  function pushScopedWeeklyLimitLine(lines, ctx, limits, modelName, label) {
    if (!Array.isArray(limits)) return
    for (let i = 0; i < limits.length; i++) {
      const entry = limits[i]
      if (!entry || typeof entry !== "object") continue
      if (entry.kind !== "weekly_scoped") continue
      const model = entry.scope && entry.scope.model
      const name = model && typeof model.display_name === "string" ? model.display_name : ""
      if (name !== modelName && name.indexOf(modelName + " ") !== 0) continue
      const percent = parseNumber(entry.percent)
      if (percent === null) continue
      lines.push(ctx.line.progress({
        label: label,
        used: percent,
        limit: 100,
        format: { kind: "percent" },
        resetsAt: ctx.util.toIso(entry.resets_at),
        periodDurationMs: 7 * 24 * 60 * 60 * 1000 // 7 days
      }))
      return
    }
  }

  // Share of the 30 days' input read from the prompt cache. Anthropic counts cache reads and writes
  // apart from `inputTokens`, so all three make up the input.
  function pushCacheHitLine(lines, ctx, daily) {
    let read = 0
    let input = 0
    for (let i = 0; i < daily.length; i++) {
      const day = daily[i] || {}
      const fields = [Number(day.inputTokens), Number(day.cacheCreationTokens), Number(day.cacheReadTokens)]
      for (let j = 0; j < fields.length; j++) if (Number.isFinite(fields[j]) && fields[j] > 0) input += fields[j]
      if (Number.isFinite(fields[2]) && fields[2] > 0) read += fields[2]
    }
    if (input > 0) lines.push(ctx.line.text({ label: "Cache Hit Rate", value: Math.round((read / input) * 100) + "%" }))
  }

  function pushLocalUsageLines(lines, ctx, usage) {
    const now = new Date()
    const todayKey = dayKeyFromDate(now)
    const yesterday = new Date(now.getTime())
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayKey = dayKeyFromDate(yesterday)

    let todayEntry = null
    let yesterdayEntry = null
    for (let i = 0; i < usage.daily.length; i++) {
      const usageDayKey = dayKeyFromUsageDate(usage.daily[i].date)
      if (usageDayKey === todayKey) {
        todayEntry = usage.daily[i]
        continue
      }
      if (usageDayKey === yesterdayKey) {
        yesterdayEntry = usage.daily[i]
      }
    }

    pushDayUsageLine(lines, ctx, "Today", todayEntry)
    pushDayUsageLine(lines, ctx, "Yesterday", yesterdayEntry)

    let totalTokens = 0
    let totalCostNanos = 0
    let hasCost = false
    for (let i = 0; i < usage.daily.length; i++) {
      const day = usage.daily[i]
      const dayTokens = Number(day.totalTokens)
      if (Number.isFinite(dayTokens)) {
        totalTokens += dayTokens
      }
      const dayCost = usageCostUsd(day)
      if (dayCost != null) {
        totalCostNanos += Math.round(dayCost * 1e9)
        hasCost = true
      }
    }
    if (totalTokens > 0) {
      lines.push(ctx.line.text({
        label: "Last 30 Days",
        value: costAndTokensLabel({ tokens: totalTokens, costUSD: hasCost ? totalCostNanos / 1e9 : null })
      }))
    }
    pushCacheHitLine(lines, ctx, usage.daily)

    pushUsageChartLine(lines, ctx, usage.daily)
    pushModelUsageLines(lines, ctx, usage.daily)
  }

  // Local spend comes from ccusage and needs no OAuth login (e.g. Claude Code on an API-key gateway),
  // so it shows under a "Not logged in" badge instead of an error card (upstream #1138). Null
  // without any recorded spend.
  function localSpendOnly(ctx) {
    const usageResult = queryTokenUsage(ctx, getClaudeHomeOverride(ctx))
    const hasSpend = (day) => Number(day && day.totalTokens) > 0 || (usageCostUsd(day) || 0) > 0
    if (usageResult.status !== "ok" || !usageResult.data.daily.some(hasSpend)) return null
    ctx.host.log.info("not logged in; showing local spend only")
    const lines = [ctx.line.badge({ label: "Status", text: "Not logged in", color: "#f59e0b" })]
    pushLocalUsageLines(lines, ctx, usageResult.data)
    return { plan: null, lines: lines }
  }

  // The Claude app's login expired or was rejected mid-probe: the card it had without that login.
  function appLoginLost(ctx) {
    const spend = localSpendOnly(ctx)
    if (spend) return spend
    throw DESKTOP_SESSION_EXPIRED
  }

  function probe(ctx) {
    const creds = loadCredentials(ctx)
    // The Claude app's login, when it can't be used now, is no login: the card stays what it was without it.
    const problem = creds && creds.problem
    if (problem || !creds || !creds.oauth || !creds.oauth.accessToken || !creds.oauth.accessToken.trim()) {
      const spend = localSpendOnly(ctx)
      if (spend) return spend
      ctx.host.log.error("probe failed: " + (problem || "not logged in"))
      throw problem || "Not logged in. Run `claude` to authenticate."
    }

    const nowMs = Date.now()
    let accessToken = creds.oauth.accessToken
    const homePath = getClaudeHomeOverride(ctx)
    const canFetchLiveUsage = hasProfileScope(creds)

    let data = null
    let lines = []
    let usageFetched = false
    let staleSince = null
    let held = false
    if (canFetchLiveUsage) {
      let account = usageAccount(ctx, creds)
      // Claude Code's status line carries no account, and with the app's login in use it may be
      // another account's (an inference-only token's): ignored then.
      let fromApp = creds.source === "desktop"
      let fallbackFromCli = false
      const snapshot = account && !fromApp ? loadLiveLimits(ctx, nowMs, accountSince(ctx, account, nowMs)) : null
      const live = snapshot && nowMs - snapshot.at < LIVE_API_INTERVAL_MS ? snapshot : null
      const last = account ? loadLastUsage(ctx, account) : null
      const lastAge = last ? nowMs - last.at : Infinity
      // The kept answer stands in for a read inside the gap, unless a status line posted since is
      // newer than it (going back to the answer would undo what the card showed).
      const lineAt = fromApp ? 0 : statusLineCapturedAt(ctx)
      const keep = !live && lastAge >= 0 && lastAge < MIN_READ_GAP_MS && lineAt <= last.at
      const fromLine = (line) => {
        const base = last ? last.data : {}
        if (nowMs - line.at < STATUS_LINE_FRESH_MS) return withLiveLimits(base, line, nowMs)
        // Claude Code has gone quiet: the newer of its last post and the last answer, with its time.
        staleSince = last ? Math.max(line.at, last.at) : line.at
        return withResetsPassed(staleSince === line.at ? withLiveLimits(base, line, nowMs) : base, nowMs)
      }
      const holdExpiredCli = () => {
        // The last numbers, with their time, until Claude Code renews its login.
        ctx.host.log.info("login expired; waiting for Claude Code to renew it")
        held = true
        if (snapshot) {
          data = fromLine(snapshot)
        } else if (last) {
          data = withResetsPassed(last.data, nowMs)
          staleSince = last.at
        } else {
          throw "Token expired. Run `claude` to log in again."
        }
      }
      if (live && last && lastAge >= 0 && lastAge < LIVE_API_INTERVAL_MS) {
        ctx.host.log.info("usage from Claude Code's status line")
        data = fromLine(live)
      } else if (keep) {
        ctx.host.log.info("usage from the answer read " + Math.round(lastAge / 1000) + "s ago")
        data = withResetsPassed(last.data, nowMs)
        staleSince = last.at
      } else if (waitsForClaudeCode(ctx, creds, nowMs)) {
        // Claude Code did not leave a current login. The Claude app renews its own while it runs,
        // so the usual card can read usage with that login when it is the same account.
        const desktop = desktopLoginForExpiredCli(ctx, creds, nowMs)
        if (desktop) {
          ctx.host.log.info("Claude Code login expired; using the Claude app's sign-in")
          Object.assign(creds, desktop)
          fromApp = true
          fallbackFromCli = true
          account = usageAccount(ctx, creds)
          accessToken = creds.oauth.accessToken
        } else {
          holdExpiredCli()
        }
      }
      if (!data && !held) {
        accessToken = creds.oauth.accessToken // Claude Code may just have renewed it
        // Proactively refresh if token is expired or about to expire
        if (needsRefresh(ctx, creds.oauth, nowMs)) {
          ctx.host.log.info("token needs refresh (expired or expiring soon)")
          const refreshed = refreshToken(ctx, creds)
          if (refreshed) {
            accessToken = refreshed
          } else if (fromApp) {
            // Expired (no refresh buffer) and the app hasn't renewed it: it does once opened.
            return appLoginLost(ctx)
          } else {
            ctx.host.log.warn("proactive refresh failed, trying with existing token")
          }
        }

        let resp
        let didRefresh = false
        try {
          resp = ctx.util.retryOnceOnAuth({
            request: (token) => {
              try {
                return fetchUsage(ctx, token || accessToken)
              } catch (e) {
                ctx.host.log.error("usage request exception: " + String(e))
                if (didRefresh) {
                  throw "Usage request failed after refresh. Try again."
                }
                throw "Usage request failed. Check your connection."
              }
            },
            refresh: () => {
              ctx.host.log.info("usage returned 401, attempting refresh")
              didRefresh = true
              return refreshToken(ctx, creds)
            },
          })
        } catch (e) {
          if (typeof e === "string") throw e
          ctx.host.log.error("usage request failed: " + String(e))
          throw "Usage request failed. Check your connection."
        }

        if (ctx.util.isAuthStatus(resp.status)) {
          ctx.host.log.error("usage returned auth error after all retries: status=" + resp.status)
          if (fallbackFromCli) {
            holdExpiredCli()
          } else if (fromApp) {
            return appLoginLost(ctx)
          } else {
            throw "Token expired. Run `claude` to log in again."
          }
        } else if (resp.status === 429) {
          // The host holds further requests to this URL until Retry-After passes (synthetic 429, no
          // network). With nothing recent to show, throw: the app keeps the last good bars under
          // this message.
          const message = rateLimitedMessage(parseRetryAfterSeconds(resp.headers))
          ctx.host.log.warn("usage rate limited (429): " + message)
          held = true
          if (live) {
            // Without an earlier answer the status line still gives the 5-hour and weekly rows.
            ctx.host.log.info("showing Claude Code's status line while rate limited")
            data = fromLine(live)
          } else if (lastAge >= 0 && lastAge < QUIET_429_MS) {
            data = withResetsPassed(last.data, nowMs)
            staleSince = last.at
          } else {
            throw message
          }
        } else {
          if (resp.status < 200 || resp.status >= 300) {
            ctx.host.log.error("usage returned error: status=" + resp.status)
            throw "Usage request failed (HTTP " + String(resp.status) + "). Try again later."
          }
          ctx.host.log.info("usage fetch succeeded")
          data = ctx.util.tryParseJson(resp.bodyText)
          if (data === null) {
            throw "Usage response invalid. Try again later."
          }
          usageFetched = true
          // After a refresh the token pair changed: key the answer to the login now on disk.
          saveLastUsage(ctx, usageAccount(ctx, creds), nowMs, data)
        }
      }
    } else {
      ctx.host.log.info("skipping live usage fetch for inference-only token")
    }

    // Fingerprint after any refresh above, so the live plan is keyed to the pair now on disk.
    const fingerprint = credentialFingerprint(ctx, creds)
    const knownLivePlan = resolveLivePlan(ctx, creds, fingerprint, usageFetched)
    const plan =
      knownLivePlan || formatPlan(ctx, creds.oauth.subscriptionType, creds.oauth.rateLimitTier)

    if (data) {
      if (data.five_hour && typeof data.five_hour.utilization === "number") {
        lines.push(ctx.line.progress({
          label: "Session",
          used: data.five_hour.utilization,
          limit: 100,
          format: { kind: "percent" },
          resetsAt: ctx.util.toIso(data.five_hour.resets_at),
          periodDurationMs: 5 * 60 * 60 * 1000 // 5 hours
        }))
      }
      if (data.seven_day && typeof data.seven_day.utilization === "number") {
        lines.push(ctx.line.progress({
          label: "Weekly",
          used: data.seven_day.utilization,
          limit: 100,
          format: { kind: "percent" },
          resetsAt: ctx.util.toIso(data.seven_day.resets_at),
          periodDurationMs: 7 * 24 * 60 * 60 * 1000 // 7 days
        }))
      }
      // Fable sits directly below Weekly (upstream #1141).
      pushScopedWeeklyLimitLine(lines, ctx, data.limits, "Fable", "Fable")
      if (data.seven_day_sonnet && typeof data.seven_day_sonnet.utilization === "number") {
        lines.push(ctx.line.progress({
          label: "Sonnet",
          used: data.seven_day_sonnet.utilization,
          limit: 100,
          format: { kind: "percent" },
          resetsAt: ctx.util.toIso(data.seven_day_sonnet.resets_at),
          periodDurationMs: 7 * 24 * 60 * 60 * 1000 // 7 days
        }))
      } else {
        // Once Sonnet's window moves into `limits` like Fable's did, the legacy key comes back null.
        pushScopedWeeklyLimitLine(lines, ctx, data.limits, "Sonnet", "Sonnet")
      }
      if (data.seven_day_omelette && typeof data.seven_day_omelette.utilization === "number") {
        lines.push(ctx.line.progress({
          label: "Claude Design",
          used: data.seven_day_omelette.utilization,
          limit: 100,
          format: { kind: "percent" },
          resetsAt: ctx.util.toIso(data.seven_day_omelette.resets_at),
          periodDurationMs: 7 * 24 * 60 * 60 * 1000 // 7 days
        }))
      }

      if (data.extra_usage && data.extra_usage.is_enabled) {
        const used = data.extra_usage.used_credits
        const limit = data.extra_usage.monthly_limit
        if (typeof used === "number" && typeof limit === "number" && limit > 0) {
          lines.push(ctx.line.progress({
            label: "Extra usage spent",
            used: ctx.fmt.dollars(used),
            limit: ctx.fmt.dollars(limit),
            format: { kind: "dollars" }
          }))
        } else if (typeof used === "number" && used > 0) {
          lines.push(ctx.line.text({ label: "Extra usage spent", value: "$" + String(ctx.fmt.dollars(used)) }))
        }
      }
      // A refresh inside the usage request leaves the new token in creds.
      // Per-model weekly limits (Fable, Sonnet) come in `limits[]` with a `percent`, not `utilization`.
      const atLimit =
        Object.values(data).some((w) => w && typeof w.utilization === "number" && w.utilization >= 100) ||
        (Array.isArray(data.limits) && data.limits.some((l) => l && (parseNumber(l.percent) ?? 0) >= 100))
      const credsAccount =
        typeof creds.oauth.accountUuid === "string" && creds.oauth.accountUuid.trim()
          ? creds.oauth.accountUuid.trim()
          : null
      pushResetGrantsLine(
        lines,
        ctx,
        resolveResetGrants(
          ctx,
          creds.oauth.accessToken,
          fingerprint,
          atLimit,
          creds.source === "desktop" ? creds.account : null,
          held,
          credsAccount
        )
      )
    }

    const usageResult = queryTokenUsage(ctx, homePath)
    if (usageResult.status === "ok") {
      pushLocalUsageLines(lines, ctx, usageResult.data)
    }

    if (lines.length === 0) {
      lines.push(ctx.line.badge({ label: "Status", text: "No usage data", color: "#a3a3a3" }))
    }

    return staleSince === null ? { plan: plan, lines: lines } : { plan: plan, lines: lines, staleSince: staleSince }
  }

  // Claude Code's `.claude.json`: inside CLAUDE_CONFIG_DIR when that is set, else in the home
  // folder. Local only.
  function readClaudeJson(ctx) {
    const override = getClaudeHomeOverride(ctx)
    const path = override ? override.replace(/[\\/]+$/, "") + "/.claude.json" : "~/.claude.json"
    return ctx.host.fs.exists(path) ? ctx.util.tryParseJson(ctx.host.fs.readText(path)) : null
  }

  function accountIdOf(claudeJson) {
    const id = claudeJson && claudeJson.oauthAccount && claudeJson.oauthAccount.accountUuid
    return typeof id === "string" && id.trim() ? id.trim() : null
  }

  // Who is signed in, for the WSL same-account check (wsl.rs).
  function accountKey(ctx) {
    // Never the Claude app's account: wsl.rs hides (and forgets) a WSL card matching this key even
    // while the usual card is off or its app login expired, and the WSL login may be the only working one.
    return accountIdOf(readClaudeJson(ctx))
  }

  globalThis.__openusage_plugin = { id: "claude", probe, accountKey }
})()
