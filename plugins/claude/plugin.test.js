import crypto from "node:crypto"
import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { makeCtx } from "../test-helpers.js"

// Helpers for keychain hash regression tests.
const expectedHash = (path) =>
  crypto.createHash("sha256").update(path).digest("hex").slice(0, 8)
const TEST_CONFIG_DIR = "/Users/test/.claude"
const HASHED_CONFIG_SERVICE = "Claude Code-credentials-" + expectedHash(TEST_CONFIG_DIR)

// The host runs every probe in a fresh runtime, so each load evaluates plugin.js anew:
// module-scope state can't leak between tests (or between probes that reload).
let loads = 0
const loadPlugin = async () => {
  await import("./plugin.js?fresh=" + loads++)
  return globalThis.__openusage_plugin
}

// Counts plain /api/oauth/usage polls only: a successful fetch is followed by one
// /api/oauth/profile lookup per token (live plan badge) and an hourly reset-grants check
// (?cedar_ember=1), which these counts ignore.
const isGrantsCheck = (url) => String(url).includes("cedar_ember=1")
const isUsagePoll = (url) => String(url).includes("/api/oauth/usage") && !isGrantsCheck(url)
const usageRequestCount = (ctx) =>
  ctx.host.http.request.mock.calls.filter((call) => isUsagePoll(call[0]?.url)).length
const grantsCheckCount = (ctx) =>
  ctx.host.http.request.mock.calls.filter((call) => isGrantsCheck(call[0]?.url)).length
// Moves the kept usage answer past the 10-minute read gap, as if the next probe came a poll later.
const ageLastRead = (ctx, ms = 10 * 60 * 1000) => {
  const path = "/tmp/openusage-test/plugin/last-usage.json"
  if (!ctx.host.fs.exists(path)) return
  const saved = JSON.parse(ctx.host.fs.readText(path))
  ctx.host.fs.writeText(path, JSON.stringify({ ...saved, at: saved.at - ms }))
}

// An extra account's own login folder (src-tauri/src/accounts.rs): the only login the plugin renews.
const asExtraAccount = (ctx) =>
  ctx.host.env.get.mockImplementation((name) =>
    name === "CLAUDE_CONFIG_DIR" ? ctx.app.appDataDir + "/accounts/claude-1a2b3c4d" : null
  )

const okUsageResponse = (body) => ({ status: 200, bodyText: JSON.stringify(body), headers: {} })

describe("claude plugin", () => {
  it("throws when no credentials", async () => {
    const ctx = makeCtx()
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
  })

  it("throws when credentials are unreadable", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => "{bad json"
    ctx.host.keychain.readGenericPassword.mockReturnValue("{bad}")
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
  })

  it("treats credentials file read failures as missing credentials", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => {
      throw new Error("disk read failed")
    }
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    expect(ctx.host.log.warn).toHaveBeenCalled()
  })

  it("warns when credentials file exists but lacks a usable access token", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { refreshToken: "only-refresh" } })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    expect(ctx.host.log.warn).toHaveBeenCalled()
  })

  it("treats keychain read errors as missing credentials", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPassword.mockImplementation(() => {
      throw new Error("keychain unavailable")
    })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    expect(ctx.host.log.info).toHaveBeenCalled()
  })

  it("prefers current-user keychain credentials when available", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    // No CLAUDE_CONFIG_DIR → upstream uses the legacy unhashed service name only.
    expect(ctx.host.keychain.readGenericPasswordForCurrentUser).toHaveBeenCalledWith(
      "Claude Code-credentials"
    )
    expect(ctx.host.keychain.readGenericPassword).not.toHaveBeenCalled()
  })

  it("falls back to legacy keychain lookup when current-user lookup misses", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockImplementation(() => {
      throw new Error("keychain item not found")
    })
    ctx.host.keychain.readGenericPassword.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    // No CLAUDE_CONFIG_DIR → upstream uses the legacy unhashed service name only.
    expect(ctx.host.keychain.readGenericPassword).toHaveBeenCalledWith("Claude Code-credentials")
  })

  it("prefers keychain over a stale credentials file (regression for #444)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = vi.fn(() =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "stale-file-token",
          refreshToken: "stale-file-refresh",
          expiresAt: Date.now() - 1000,
          subscriptionType: "pro",
        },
      })
    )
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockReturnValue(
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "keychain-token",
          refreshToken: "keychain-refresh",
          expiresAt: Date.now() + 60 * 60 * 1000,
          subscriptionType: "pro",
        },
      })
    )
    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        throw new Error("stale file refresh should not be attempted")
      }
      return {
        status: 200,
        bodyText: JSON.stringify({
          five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        }),
      }
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.fs.readText).not.toHaveBeenCalledWith(expect.stringContaining(".credentials.json"))
    expect(ctx.host.http.request).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer keychain-token" }),
      })
    )
  })

  it("falls back to keychain when credentials file is corrupt", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => "{bad json"
    ctx.host.keychain.readGenericPassword.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
  })

  it("reads credentials from CLAUDE_CONFIG_DIR and passes it to ccusage", async () => {
    const ctx = makeCtx()
    const configDir = "/tmp/custom-claude-home"
    const configCredFile = configDir + "/.credentials.json"
    const credsJson = JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.env.get.mockImplementation((name) => (name === "CLAUDE_CONFIG_DIR" ? configDir : null))
    ctx.host.fs.exists = vi.fn((path) => path === configCredFile)
    ctx.host.fs.readText = vi.fn((path) => {
      if (path !== configCredFile) {
        throw new Error("unexpected readText path: " + path)
      }
      return credsJson
    })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    ctx.host.ccusage.query = vi.fn(() => ({ status: "ok", data: { daily: [] } }))

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.fs.readText).toHaveBeenCalledWith(configCredFile)
    expect(ctx.host.ccusage.query).toHaveBeenCalledWith(
      expect.objectContaining({ homePath: configDir })
    )
  })

  it("looks up Claude Code-staging-oauth-credentials in keychain", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.env.get.mockImplementation((name) => {
      if (name === "USER_TYPE") return "ant"
      if (name === "USE_STAGING_OAUTH") return "1"
      return null
    })
    ctx.host.keychain.readGenericPassword.mockImplementation((service) => {
      if (service === "Claude Code-staging-oauth-credentials") {
        return JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
      }
      if (service === "Claude Code-credentials") {
        return JSON.stringify({ claudeAiOauth: { refreshToken: "fallback-only" } })
      }
      return null
    })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.keychain.readGenericPassword).toHaveBeenCalledWith(
      "Claude Code-staging-oauth-credentials"
    )
  })

  it("finds the hashed keychain entry when CLAUDE_CONFIG_DIR is set (regression for #423)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CONFIG_DIR" ? TEST_CONFIG_DIR : null
    )
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockImplementation((service) => {
      if (service === HASHED_CONFIG_SERVICE) {
        return JSON.stringify({ claudeAiOauth: { accessToken: "tok", subscriptionType: "pro" } })
      }
      return null
    })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.keychain.readGenericPasswordForCurrentUser).toHaveBeenCalledWith(
      HASHED_CONFIG_SERVICE
    )
  })

  it("falls back to legacy unhashed entry when CLAUDE_CONFIG_DIR is set but no hashed entry exists", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CONFIG_DIR" ? TEST_CONFIG_DIR : null
    )
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockImplementation((service) => {
      if (service === "Claude Code-credentials") {
        return JSON.stringify({ claudeAiOauth: { accessToken: "tok", subscriptionType: "pro" } })
      }
      return null  // hashed lookup misses → legacy candidate is tried next
    })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.keychain.readGenericPasswordForCurrentUser).toHaveBeenCalledWith(
      HASHED_CONFIG_SERVICE
    )
    expect(ctx.host.keychain.readGenericPasswordForCurrentUser).toHaveBeenCalledWith(
      "Claude Code-credentials"
    )
  })

  it("does NOT compute a hash when CLAUDE_CONFIG_DIR is unset (matches upstream)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { accessToken: "tok", subscriptionType: "pro" } })
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    plugin.probe(ctx)
    // Only the legacy unhashed service is consulted — no hashed candidate. (The login is read
    // again before a refresh, in case Claude Code renewed it meanwhile.)
    const calls = ctx.host.keychain.readGenericPasswordForCurrentUser.mock.calls.map((c) => c[0])
    expect([...new Set(calls)]).toEqual(["Claude Code-credentials"])
  })

  it("composes the staging-oauth keychain hash correctly", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.env.get.mockImplementation((name) => {
      if (name === "CLAUDE_CONFIG_DIR") return TEST_CONFIG_DIR
      if (name === "USER_TYPE") return "ant"
      if (name === "USE_STAGING_OAUTH") return "1"
      return null
    })
    const hashedStagingService =
      "Claude Code-staging-oauth-credentials-" + expectedHash(TEST_CONFIG_DIR)
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockImplementation((service) => {
      if (service === hashedStagingService) {
        return JSON.stringify({ claudeAiOauth: { accessToken: "tok", subscriptionType: "pro" } })
      }
      return null
    })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.keychain.readGenericPasswordForCurrentUser).toHaveBeenCalledWith(
      hashedStagingService
    )
  })

  it("hashes CLAUDE_CONFIG_DIR verbatim (no tilde expansion, NFC-normalized)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    // Raw, tilde-prefixed value: hashed verbatim. Upstream applies .normalize("NFC"),
    // which is a no-op for ASCII so the hash matches a plain sha256 of the string.
    const rawConfigDir = "~/some-custom-claude-home"
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CONFIG_DIR" ? rawConfigDir : null
    )
    const hashedService = "Claude Code-credentials-" + expectedHash(rawConfigDir)
    ctx.host.keychain.readGenericPasswordForCurrentUser.mockImplementation((service) => {
      if (service === hashedService) {
        return JSON.stringify({ claudeAiOauth: { accessToken: "tok", subscriptionType: "pro" } })
      }
      return null
    })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.keychain.readGenericPasswordForCurrentUser).toHaveBeenCalledWith(
      hashedService
    )
  })

  it("uses env-injected OAuth tokens without hitting /api/oauth/usage", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.fs.readText = () => {
      throw new Error("unexpected file read")
    }
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CODE_OAUTH_TOKEN" ? "env-oauth-token" : null
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    ctx.host.ccusage.query = vi.fn(() => ({
      status: "ok",
      data: {
        daily: [
          {
            date: "2024-01-01",
            inputTokens: 100,
            outputTokens: 50,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
            totalTokens: 150,
            totalCost: 0.25,
          },
        ],
      },
    }))

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    expect(
      ctx.host.http.request.mock.calls.some((call) => String(call[0]?.url).includes("/api/oauth/usage"))
    ).toBe(false)
    expect(result.lines.find((line) => line.label === "Last 30 Days")?.value).toContain("150 tokens")
  })

  it("prefers a stored profile-scoped login over CLAUDE_CODE_OAUTH_TOKEN for live usage (regression for upstream #865)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "stored-token",
          scopes: ["user:inference", "user:profile"],
          subscriptionType: "pro",
        },
      })
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CODE_OAUTH_TOKEN" ? "env-oauth-token" : null
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    // The ambient env token must not shadow the stored login that CAN read live usage.
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.http.request).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer stored-token" }),
      })
    )
  })

  it("prefers a profile-scoped file login over a scope-less keychain entry when an env token is set (upstream #865)", async () => {
    const ctx = makeCtx()
    // Keychain wins normally, but this entry cannot read live usage…
    ctx.host.keychain.readGenericPassword.mockReturnValue(
      JSON.stringify({
        claudeAiOauth: { accessToken: "keychain-token", scopes: ["user:inference"] },
      })
    )
    // …while the credentials file holds a profile-scoped login that can.
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "file-token",
          scopes: ["user:inference", "user:profile"],
          subscriptionType: "pro",
        },
      })
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CODE_OAUTH_TOKEN" ? "env-oauth-token" : null
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    // Every stored candidate must be considered — not just the first (keychain) one.
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.http.request).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer file-token" }),
      })
    )
  })

  it("falls back to the env token when the stored login lacks user:profile scope", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "stored-token",
          scopes: ["user:inference"],
          subscriptionType: "pro",
        },
      })
    ctx.host.env.get.mockImplementation((name) =>
      name === "CLAUDE_CODE_OAUTH_TOKEN" ? "env-oauth-token" : null
    )

    const plugin = await loadPlugin()
    plugin.probe(ctx)

    // Neither credential can read live usage — no usage call is made.
    expect(
      ctx.host.http.request.mock.calls.some((call) => String(call[0]?.url).includes("/api/oauth/usage"))
    ).toBe(false)
  })

  it("renders usage lines from response", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        seven_day: { utilization: 20, resets_at: "2099-01-01T00:00:00.000Z" },
        extra_usage: { is_enabled: true, used_credits: 500, monthly_limit: 1000 },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.plan).toBe("Pro")
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(result.lines.find((line) => line.label === "Weekly")).toBeTruthy()
  })

  it("names the Max tiers as Anthropic does since 2026-10-30: Max 5x is Max, Max 20x is Ultra", async () => {
    const runCase = async (rateLimitTier, expectedPlan, subscriptionType = "max") => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () =>
        JSON.stringify({
          claudeAiOauth: {
            accessToken: "token",
            subscriptionType,
            rateLimitTier,
          },
        })
      ctx.host.http.request.mockReturnValue({
        status: 200,
        bodyText: JSON.stringify({
          five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        }),
      })

      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      expect(result.plan).toBe(expectedPlan)
    }

    await runCase("default_claude_max_20x", "Ultra")
    await runCase("claude_max_subscription_20x", "Ultra")
    await runCase("default_claude_max_5x", "Max")
    await runCase("default_claude_max_10x", "Max")
    await runCase(undefined, "Max")
    // Other plans keep their tier.
    await runCase("default_claude_max_5x", "Team 5x", "team")
    await runCase(undefined, "Pro", "pro")
  })

  it("omits resetsAt when resets_at is missing", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 0 },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    const sessionLine = result.lines.find((line) => line.label === "Session")
    expect(sessionLine).toBeTruthy()
    expect(sessionLine.resetsAt).toBeUndefined()
  })

  it("throws token expired on 401", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({ status: 401, bodyText: "" })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Token expired")
  })

  // A 429 throws so the app keeps the previous bars under the message; the host gates the
  // follow-up requests (plugin module state does not survive between probes).
  it.each([
    [{}, "Rate limited by Anthropic, try again later"],
    [{ "Retry-After": "0" }, "Rate limited by Anthropic, try again later"],
    [{ "Retry-After": "600" }, "Rate limited by Anthropic, retry in ~10m"],
    [{ "retry-after": "61" }, "Rate limited by Anthropic, retry in ~2m"],
  ])("throws a rate-limit error on 429 (headers %j)", async (headers, message) => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({ status: 429, bodyText: "", headers: headers })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow(message)
    expect(usageRequestCount(ctx)).toBe(1)
    expect(ctx.host.ccusage.query).not.toHaveBeenCalled()
  })

  it("uses keychain credentials", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPassword.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        seven_day_sonnet: { utilization: 5, resets_at: "2099-01-01T00:00:00.000Z" },
        extra_usage: { is_enabled: true, used_credits: 250 },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Sonnet")).toBeTruthy()
    expect(result.lines.find((line) => line.label === "Extra usage spent")).toBeTruthy()
  })

  it("renders Claude Design line from seven_day_omelette with normalized resetsAt", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        seven_day_omelette: { utilization: 7, resets_at: "2099-01-01 00:00:00 UTC" },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    const line = result.lines.find((l) => l.label === "Claude Design")
    expect(line).toBeTruthy()
    expect(line.used).toBe(7)
    expect(line.limit).toBe(100)
    expect(line.format).toEqual({ kind: "percent" })
    expect(line.resetsAt).toBe("2099-01-01T00:00:00.000Z")
  })

  it("omits Claude Design line when seven_day_omelette has no utilization", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        seven_day_omelette: {},
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((l) => l.label === "Claude Design")).toBeUndefined()
  })

  it("omits Claude Design line when seven_day_omelette utilization is non-numeric", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        seven_day_omelette: { utilization: "5", resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((l) => l.label === "Claude Design")).toBeUndefined()
  })

  it("renders Fable weekly limit from the limits array (regression for upstream #814)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "max" } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        seven_day: { utilization: 20, resets_at: "2099-01-01T00:00:00.000Z" },
        seven_day_sonnet: null,
        limits: [
          { kind: "session", group: "session", percent: 10, resets_at: "2099-01-01T00:00:00.000Z" },
          { kind: "weekly_all", group: "weekly", percent: 20, resets_at: "2099-01-08T00:00:00.000Z" },
          {
            kind: "weekly_scoped",
            group: "weekly",
            percent: 7,
            resets_at: "2099-01-08T00:00:00.000Z",
            scope: { model: { display_name: "Fable", id: null }, surface: null },
          },
        ],
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    const fableLine = result.lines.find((l) => l.label === "Fable")
    expect(fableLine).toBeTruthy()
    expect(fableLine.used).toBe(7)
    expect(fableLine.limit).toBe(100)
    expect(fableLine.format).toEqual({ kind: "percent" })
    expect(fableLine.resetsAt).toBe("2099-01-08T00:00:00.000Z")
    expect(fableLine.periodDurationMs).toBe(7 * 24 * 60 * 60 * 1000)
    // Legacy top-level keys still render; a null seven_day_sonnet simply skips the Sonnet row.
    expect(result.lines.find((l) => l.label === "Session")).toBeTruthy()
    expect(result.lines.find((l) => l.label === "Weekly")).toBeTruthy()
    expect(result.lines.find((l) => l.label === "Sonnet")).toBeUndefined()
  })

  it("omits the Fable line when limits has no matching weekly_scoped entry", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "max" } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        limits: [
          null,
          { kind: "weekly_all", group: "weekly", percent: 20 },
          // Different model — not the Fable bucket.
          { kind: "weekly_scoped", percent: 12, scope: { model: { display_name: "Sonnet" } } },
          // Non-numeric percent is skipped.
          { kind: "weekly_scoped", percent: "n/a", scope: { model: { display_name: "Fable" } } },
        ],
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((l) => l.label === "Fable")).toBeUndefined()
    expect(result.lines.find((l) => l.label === "Session")).toBeTruthy()
  })

  it("reads Sonnet from the limits array when the legacy key is null, versioned names included", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "max" } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        seven_day_sonnet: null,
        limits: [
          { kind: "weekly_scoped", percent: 31, resets_at: "2099-01-08T00:00:00.000Z", scope: { model: { display_name: "Sonnet 5.5" } } },
          // "Sonnets" is another name, not a Sonnet version.
          { kind: "weekly_scoped", percent: 99, scope: { model: { display_name: "Sonnets" } } },
        ],
      }),
    })

    const plugin = await loadPlugin()
    const sonnet = plugin.probe(ctx).lines.filter((l) => l.label === "Sonnet")
    expect(sonnet).toHaveLength(1)
    expect(sonnet[0].used).toBe(31)
    expect(sonnet[0].resetsAt).toBe("2099-01-08T00:00:00.000Z")
  })

  it("prefers the legacy seven_day_sonnet over a scoped Sonnet entry", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "max" } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        seven_day_sonnet: { utilization: 5, resets_at: "2099-01-08T00:00:00.000Z" },
        limits: [{ kind: "weekly_scoped", percent: 31, scope: { model: { display_name: "Sonnet" } } }],
      }),
    })

    const plugin = await loadPlugin()
    const sonnet = plugin.probe(ctx).lines.filter((l) => l.label === "Sonnet")
    expect(sonnet.map((l) => l.used)).toEqual([5])
  })

  it("accepts a numeric-string percent for the scoped weekly limit (upstream ProviderParse.number)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "max" } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        limits: [
          { kind: "weekly_scoped", percent: "7", scope: { model: { display_name: "Fable" } } },
        ],
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    const fableLine = result.lines.find((l) => l.label === "Fable")
    expect(fableLine).toBeTruthy()
    expect(fableLine.used).toBe(7)
  })

  it("omits extra usage line when used credits are zero and no limit exists", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        extra_usage: { is_enabled: true, used_credits: 0, monthly_limit: null },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Extra usage spent")).toBeUndefined()
  })

  it("uses keychain credentials when value is hex-encoded JSON", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    const json = JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } }, null, 2)
    const hex = Buffer.from(json, "utf8").toString("hex")
    ctx.host.keychain.readGenericPassword.mockReturnValue(hex)
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 1, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
  })

  it("accepts 0x-prefixed hex keychain credentials", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    const json = JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } }, null, 2)
    const hex = "0x" + Buffer.from(json, "utf8").toString("hex")
    ctx.host.keychain.readGenericPassword.mockReturnValue(hex)
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 1, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
  })

  it("decodes hex-encoded UTF-8 correctly (non-ascii json)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    const json = JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pró" } }, null, 2)
    const hex = Buffer.from(json, "utf8").toString("hex")
    ctx.host.keychain.readGenericPassword.mockReturnValue(hex)
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 1, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).not.toThrow()
  })

  it("decodes 3-byte and 4-byte UTF-8 in hex-encoded JSON", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    const json = JSON.stringify(
      { claudeAiOauth: { accessToken: "token", subscriptionType: "pro€🙂" } },
      null,
      2
    )
    const hex = Buffer.from(json, "utf8").toString("hex")
    ctx.host.keychain.readGenericPassword.mockReturnValue(hex)
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 1, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).not.toThrow()
  })

  it("uses custom UTF-8 decoder when TextDecoder is unavailable", async () => {
    const original = globalThis.TextDecoder
    // Force plugin to use its fallback decoder.
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      const json = JSON.stringify(
        { claudeAiOauth: { accessToken: "token", subscriptionType: "pró€🙂" } },
        null,
        2
      )
      const hex = Buffer.from(json, "utf8").toString("hex")
      ctx.host.keychain.readGenericPassword.mockReturnValue(hex)
      ctx.host.http.request.mockReturnValue({
        status: 200,
        bodyText: JSON.stringify({
          five_hour: { utilization: 1, resets_at: "2099-01-01T00:00:00.000Z" },
        }),
      })
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).not.toThrow()
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("custom decoder tolerates invalid byte sequences", async () => {
    const original = globalThis.TextDecoder
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      // Invalid UTF-8 bytes (will produce replacement chars).
      ctx.host.keychain.readGenericPassword.mockReturnValue("c200ff")
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("custom decoder handles truncated 3-byte sequences in hex payloads", async () => {
    const original = globalThis.TextDecoder
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      ctx.host.keychain.readGenericPassword.mockReturnValue("e282")
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("custom decoder handles truncated 2-byte sequences in hex payloads", async () => {
    const original = globalThis.TextDecoder
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      ctx.host.keychain.readGenericPassword.mockReturnValue("c2")
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("custom decoder handles invalid 3-byte continuation sequences in hex payloads", async () => {
    const original = globalThis.TextDecoder
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      ctx.host.keychain.readGenericPassword.mockReturnValue("e228a1")
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("custom decoder handles invalid 4-byte sequences in hex payloads", async () => {
    const original = globalThis.TextDecoder
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      ctx.host.keychain.readGenericPassword.mockReturnValue("f0808080")
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("custom decoder handles truncated 4-byte sequences in hex payloads", async () => {
    const original = globalThis.TextDecoder
    // eslint-disable-next-line no-undef
    delete globalThis.TextDecoder
    try {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => false
      ctx.host.keychain.readGenericPassword.mockReturnValue("f09f98")
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    } finally {
      globalThis.TextDecoder = original
    }
  })

  it("treats invalid hex credentials as not logged in", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPassword.mockReturnValue("0x123") // odd length
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
  })

  it("throws on http errors and parse failures", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValueOnce({ status: 500, bodyText: "" })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("HTTP 500")

    ctx.host.http.request.mockReturnValueOnce({ status: 200, bodyText: "not-json" })
    expect(() => plugin.probe(ctx)).toThrow("Usage response invalid")
  })

  it("throws on request errors", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockImplementation(() => {
      throw new Error("boom")
    })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Usage request failed")
  })

  it("shows status badge when no usage data and ccusage is unavailable", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({}),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((l) => l.label === "Today")).toBeUndefined()
    expect(result.lines.find((l) => l.label === "Yesterday")).toBeUndefined()
    expect(result.lines.find((l) => l.label === "Last 30 Days")).toBeUndefined()
    const statusLine = result.lines.find((l) => l.label === "Status")
    expect(statusLine).toBeTruthy()
    expect(statusLine.text).toBe("No usage data")
  })

  it("passes resetsAt through as ISO when present", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.fs.exists = () => true
    const now = new Date("2026-02-02T00:00:00.000Z").getTime()
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(now)
    const fiveHourIso = new Date(now + 30_000).toISOString()
    const sevenDayIso = new Date(now + 5 * 60_000).toISOString()
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: fiveHourIso },
        seven_day: { utilization: 20, resets_at: sevenDayIso },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")?.resetsAt).toBe(fiveHourIso)
    expect(result.lines.find((line) => line.label === "Weekly")?.resetsAt).toBe(sevenDayIso)
    nowSpy.mockRestore()
  })

  it("normalizes resets_at without timezone (microseconds) into ISO for resetsAt", async () => {
    const ctx = makeCtx()
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.fs.exists = () => true
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.123456" },
      }),
    })
    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")?.resetsAt).toBe(
      "2099-01-01T00:00:00.123Z"
    )
  })

  it("refreshes token when expired and persists updated credentials", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "old-token",
          refreshToken: "refresh",
          expiresAt: Date.now() - 1000,
          subscriptionType: "pro",
        },
      })

    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        return {
          status: 200,
          bodyText: JSON.stringify({ access_token: "new-token", expires_in: 3600, refresh_token: "refresh2" }),
        }
      }
      return {
        status: 200,
        bodyText: JSON.stringify({
          five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        }),
      }
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(ctx.host.fs.writeText).toHaveBeenCalled()
  })

  it("retries usage request after 401 by refreshing once", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() + 60_000,
          subscriptionType: "pro",
        },
      })

    let usageCalls = 0
    let firstUsageHeaders = null
    ctx.host.http.request.mockImplementation((opts) => {
      if (isUsagePoll(opts.url)) {
        usageCalls += 1
        if (!firstUsageHeaders) firstUsageHeaders = opts.headers
        if (usageCalls === 1) {
          return { status: 401, bodyText: "" }
        }
        return {
          status: 200,
          bodyText: JSON.stringify({
            five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
          }),
        }
      }
      // Refresh
      return {
        status: 200,
        bodyText: JSON.stringify({ access_token: "token2", expires_in: 3600 }),
      }
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(usageCalls).toBe(2)
    expect(firstUsageHeaders["User-Agent"]).toBe("claude-cli/2.1.294 (external, cli)")
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
  })

  it("throws session expired when refresh returns invalid_grant", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() - 1,
        },
      })

    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        return { status: 400, bodyText: JSON.stringify({ error: "invalid_grant" }) }
      }
      return { status: 500, bodyText: "" }
    })

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Session expired")
  })

  it("throws token expired when usage remains unauthorized after refresh", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() + 60_000,
        },
      })

    let usageCalls = 0
    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/api/oauth/usage")) {
        usageCalls += 1
        if (usageCalls === 1) return { status: 401, bodyText: "" }
        return { status: 403, bodyText: "" }
      }
      return { status: 200, bodyText: JSON.stringify({ access_token: "token2", expires_in: 3600 }) }
    })

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Token expired")
  })

  it("throws token expired when refresh is unauthorized", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() - 1,
        },
      })

    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        return { status: 401, bodyText: JSON.stringify({ error: "nope" }) }
      }
      return { status: 500, bodyText: "" }
    })

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Token expired")
  })

  it("logs when saving credentials file fails", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "old-token",
          refreshToken: "refresh",
          expiresAt: Date.now() - 1000,
        },
      })
    ctx.host.fs.writeText.mockImplementation(() => {
      throw new Error("disk full")
    })
    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        return { status: 200, bodyText: JSON.stringify({ access_token: "new-token", expires_in: 3600 }) }
      }
      return {
        status: 200,
        bodyText: JSON.stringify({
          five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        }),
      }
    })
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).not.toThrow()
    expect(ctx.host.log.error).toHaveBeenCalled()
  })

  it("continues when refresh request throws non-string error (returns null)", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() - 1,
        },
      })

    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        throw new Error("network")
      }
      return {
        status: 200,
        bodyText: JSON.stringify({
          five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
        }),
      }
    })

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).not.toThrow()
  })

  it("falls back to keychain when file oauth exists but has no access token", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { refreshToken: "only-refresh" } })
    ctx.host.keychain.readGenericPassword.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { accessToken: "keychain-token", subscriptionType: "pro" } })
    )
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
  })

  it("treats keychain oauth without access token as not logged in", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => false
    ctx.host.keychain.readGenericPassword.mockReturnValue(
      JSON.stringify({ claudeAiOauth: { refreshToken: "only-refresh" } })
    )
    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Not logged in")
  })

  it("continues with existing token when refresh cannot return a usable token", async () => {
    const baseCreds = JSON.stringify({
      claudeAiOauth: {
        accessToken: "token",
        refreshToken: "refresh",
        expiresAt: Date.now() - 1,
      },
    })

    const runCase = async (refreshResp) => {
      const ctx = makeCtx()
      asExtraAccount(ctx)
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => baseCreds
      ctx.host.http.request.mockImplementation((opts) => {
        if (String(opts.url).includes("/v1/oauth/token")) return refreshResp
        return {
          status: 200,
          bodyText: JSON.stringify({
            five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
          }),
        }
      })

      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    }

    await runCase({ status: 500, bodyText: "" })
    await runCase({ status: 200, bodyText: "not-json" })
    await runCase({ status: 200, bodyText: JSON.stringify({}) })
  })

  it("skips proactive refresh when token is not near expiry", async () => {
    const ctx = makeCtx()
    const now = 1_700_000_000_000
    vi.spyOn(Date, "now").mockReturnValue(now)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: now + 24 * 60 * 60 * 1000,
          subscriptionType: "pro",
        },
      })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    plugin.probe(ctx)
    expect(
      ctx.host.http.request.mock.calls.some((call) => String(call[0]?.url).includes("/v1/oauth/token"))
    ).toBe(false)
  })

  // Claude Code renews the login it uses. A renewal from here spends its single-use refresh token (upstream
  // #1417) and, asking for fewer permissions than the login lists, left one Claude Code couldn't renew: it
  // asked for `/login` 8 hours later (anthropics/claude-code#113803).
  describe("whose login the plugin renews", () => {
    const DIR = "/tmp/openusage-test/plugin"
    const CREDS = "~/.claude/.credentials.json"
    const RESETS = "2099-01-01T00:00:00.000Z"
    const HOUR = 60 * 60_000
    const SCOPES = ["user:inference", "user:profile", "user:plugins", "user:privacy_consents:write"]
    const login = (accessToken, refreshToken, expiresInMs) => JSON.stringify({
      mcpOAuth: { github: { accessToken: "mcp" } },
      claudeAiOauth: { accessToken, refreshToken, expiresAt: Date.now() + expiresInMs, subscriptionType: "pro", scopes: SCOPES },
    })
    const usage = okUsageResponse({
      five_hour: { utilization: 10, resets_at: "2020-01-01T00:00:00.000Z" },
      seven_day: { utilization: 40, resets_at: RESETS },
    })
    const isRenewal = (opts) => String(opts.url).includes("/v1/oauth/token")
    const renewals = (ctx) => ctx.host.http.request.mock.calls.filter(([opts]) => isRenewal(opts))
    const usageTokens = (ctx) =>
      ctx.host.http.request.mock.calls.filter(([opts]) => isUsagePoll(opts.url)).map(([opts]) => opts.headers.Authorization)
    const used = (result, label) => result.lines.find((l) => l.label === label)?.used
    const probe = async (ctx) => (await loadPlugin()).probe(ctx)

    describe("Claude Code's own: never", () => {
      // Read once while the login was good, then the PC was off for 9 hours.
      const afterANight = async () => {
        const ctx = makeCtx()
        ctx.host.fs.writeText(CREDS, login("old", "r1", HOUR))
        ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
        ctx.host.http.request.mockReturnValue(usage)
        await probe(ctx)
        ageLastRead(ctx, 9 * HOUR)
        ctx.host.fs.writeText(CREDS, login("old", "r1", -HOUR))
        ctx.host.http.request.mockClear()
        return ctx
      }

      it("shows the last numbers, with their time and without a request, until Claude Code renews it", async () => {
        const ctx = await afterANight()
        const stored = ctx.host.fs.readText(CREDS)
        const { at } = JSON.parse(ctx.host.fs.readText(DIR + "/last-usage.json"))
        const waiting = await probe(ctx)
        expect(waiting.staleSince).toBe(at)
        expect(used(waiting, "Weekly")).toBe(40)
        expect(used(waiting, "Session")).toBe(0) // reset since
        expect(ctx.host.http.request).not.toHaveBeenCalled()
        expect(ctx.host.fs.readText(CREDS)).toBe(stored)

        ctx.host.fs.writeText(CREDS, login("renewed", "r2", 8 * HOUR))
        expect((await probe(ctx)).staleSince).toBeUndefined()
        expect(usageTokens(ctx)).toEqual(["Bearer renewed"])
      })

      describe("asked to renew it (host: claude_code.rs)", () => {
        const withClaudeCode = (ctx, renewLogin) => (ctx.host.claudeCode = { renewLogin: vi.fn(renewLogin) }).renewLogin

        it("Claude Code does, and the card reads live numbers with it", async () => {
          const ctx = await afterANight()
          const ask = withClaudeCode(ctx, () => {
            ctx.host.fs.writeText(CREDS, login("renewed", "r2", 8 * HOUR))
            return true
          })
          const live = await probe(ctx)
          expect(ask).toHaveBeenCalledTimes(1)
          expect(live.staleSince).toBeUndefined()
          expect(usageTokens(ctx)).toEqual(["Bearer renewed"])
          expect(renewals(ctx)).toHaveLength(0)
        })

        it.each([
          ["it isn't there, or was asked a moment ago", false],
          ["it couldn't", true],
        ])("the last numbers stay when %s", async (_, answer) => {
          const ctx = await afterANight()
          withClaudeCode(ctx, () => answer)
          const waiting = await probe(ctx)
          expect(used(waiting, "Weekly")).toBe(40)
          expect(waiting.staleSince).toBeDefined()
          expect(ctx.host.http.request).not.toHaveBeenCalled()
        })

        it("not with an OAuth server of the user's own: the host only checks that Anthropic's answers quickly", async () => {
          const ctx = await afterANight()
          const ask = withClaudeCode(ctx, () => true)
          ctx.host.env.get.mockImplementation((name) =>
            name === "CLAUDE_CODE_CUSTOM_OAUTH_URL" ? "https://claude.fedstart.com" : null)
          expect((await probe(ctx)).staleSince).toBeDefined()
          expect(ask).not.toHaveBeenCalled()
        })

        it("not while the login is good, nor once the sign-in itself has ended", async () => {
          const ctx = await afterANight()
          const ask = withClaudeCode(ctx, () => true)
          ctx.host.fs.writeText(CREDS, login("good", "r2", HOUR))
          expect((await probe(ctx)).staleSince).toBeUndefined()

          ageLastRead(ctx)
          const ended = JSON.parse(login("old", "r1", -HOUR))
          ended.claudeAiOauth.refreshTokenExpiresAt = Date.now() - 1000
          ctx.host.fs.writeText(CREDS, JSON.stringify(ended))
          await expect(probe(ctx)).rejects.toThrow("Session expired")
          expect(ask).not.toHaveBeenCalled()
        })
      })

      it("shows Claude Code's last status line post when it is newer than the last answer", async () => {
        const ctx = await afterANight()
        const { at } = JSON.parse(ctx.host.fs.readText(DIR + "/last-usage.json"))
        ctx.host.fs.writeText(DIR + "/account-seen.json", JSON.stringify({ account: "acc-1", since: 0 }))
        ctx.host.fs.writeText(DIR + "/statusline.json", JSON.stringify({
          capturedAt: at + 20 * 60_000, sevenDay: { usedPercent: 44, resetsAtMs: Date.parse(RESETS) },
        }))
        const waiting = await probe(ctx)
        expect(used(waiting, "Weekly")).toBe(44)
        expect(waiting.staleSince).toBe(at + 20 * 60_000)
        expect(ctx.host.http.request).not.toHaveBeenCalled()
      })

      it("asks to run `claude`, without a request, when there are no numbers yet", async () => {
        const ctx = makeCtx()
        ctx.host.fs.writeText(CREDS, login("old", "r1", -HOUR))
        await expect(probe(ctx)).rejects.toThrow("Token expired. Run `claude` to log in again.")
        expect(ctx.host.http.request).not.toHaveBeenCalled()
      })

      it("asks for a sign-in once Claude Code can't renew it either: its refresh token has ended", async () => {
        const ctx = await afterANight()
        const ended = JSON.parse(ctx.host.fs.readText(CREDS))
        ended.claudeAiOauth.refreshTokenExpiresAt = Date.now() - 1000
        ctx.host.fs.writeText(CREDS, JSON.stringify(ended))
        await expect(probe(ctx)).rejects.toThrow("Session expired. Run `claude` to log in again.")
        expect(ctx.host.http.request).not.toHaveBeenCalled()
      })

      it("leaves one the endpoint rejects before its time alone too", async () => {
        const ctx = makeCtx()
        const stored = login("old", "r1", HOUR)
        ctx.host.fs.writeText(CREDS, stored)
        ctx.host.http.request.mockReturnValue({ status: 401, bodyText: "" })
        await expect(probe(ctx)).rejects.toThrow("Token expired. Run `claude` to log in again.")
        expect(renewals(ctx)).toHaveLength(0)
        expect(ctx.host.fs.readText(CREDS)).toBe(stored)
      })

      it("takes the one Claude Code renewed while the endpoint was rejecting the old one", async () => {
        const ctx = makeCtx()
        ctx.host.fs.writeText(CREDS, login("old", "r1", HOUR))
        ctx.host.http.request.mockImplementation((opts) => {
          if (opts.headers.Authorization !== "Bearer old") return usage
          ctx.host.fs.writeText(CREDS, login("renewed", "r2", 8 * HOUR))
          return { status: 401, bodyText: "" }
        })
        expect(used(await probe(ctx), "Weekly")).toBe(40)
        expect(usageTokens(ctx)).toEqual(["Bearer old", "Bearer renewed"])
        expect(renewals(ctx)).toHaveLength(0)
      })

      it("never swaps a rejected file login for a scope-less keychain token (env token set)", async () => {
        const ctx = makeCtx()
        ctx.host.keychain.readGenericPassword.mockReturnValue(JSON.stringify({
          claudeAiOauth: { accessToken: "keychain-token", expiresAt: Date.now() + HOUR, scopes: ["user:inference"] },
        }))
        ctx.host.fs.writeText(CREDS, login("old", "r1", HOUR))
        ctx.host.env.get.mockImplementation((name) => (name === "CLAUDE_CODE_OAUTH_TOKEN" ? "env-oauth-token" : null))
        ctx.host.http.request.mockReturnValue({ status: 401, bodyText: "" })
        await expect(probe(ctx)).rejects.toThrow("Token expired")
        expect(usageTokens(ctx)).toEqual(["Bearer old"])
      })

      it.each([
        ["the user's own CLAUDE_CONFIG_DIR", "C:\\Users\\me\\.claude-work"],
        ["a folder that only looks like the app's", "C:\\data\\app\\accounts-old\\claude-1a2b3c4d"],
      ])("the same in %s", async (_, home) => {
        const ctx = makeCtx()
        ctx.app.appDataDir = "C:\\data\\app"
        ctx.host.env.get.mockImplementation((name) => (name === "CLAUDE_CONFIG_DIR" ? home : null))
        ctx.host.fs.writeText(home + "/.credentials.json", login("old", "r1", -HOUR))
        await expect(probe(ctx)).rejects.toThrow("Token expired")
        expect(ctx.host.http.request).not.toHaveBeenCalled()
      })
    })

    describe("an extra account's, in the app's own folder: yes", () => {
      const HOME = "C:\\data\\app\\accounts\\claude-1a2b3c4d"
      const FILE = HOME + "/.credentials.json"
      const setup = (answer, expiresInMs = -HOUR) => {
        const ctx = makeCtx()
        ctx.app.appDataDir = "C:\\data\\app"
        ctx.host.env.get.mockImplementation((name) => (name === "CLAUDE_CONFIG_DIR" ? HOME : null))
        ctx.host.fs.writeText(FILE, login("old", "r1", expiresInMs))
        ctx.host.http.request.mockImplementation((opts) => (isRenewal(opts) ? answer(ctx) : usage))
        return ctx
      }
      const granted = (extra) => () => ({
        status: 200,
        bodyText: JSON.stringify({ access_token: "new", refresh_token: "r2", expires_in: 28_800, ...extra }),
      })

      it("asks for no permissions of its own, and stores the ones the server says it has", async () => {
        const ctx = setup(granted({ scope: "user:inference user:profile" }))
        ctx.host.claudeCode = { renewLogin: vi.fn(() => true) }
        expect(used(await probe(ctx), "Weekly")).toBe(40)
        expect(JSON.parse(renewals(ctx)[0][0].bodyText)).toEqual({
          grant_type: "refresh_token", refresh_token: "r1", client_id: "9d1c250a-e61b-44d9-88ed-5944d1962f5e",
        })
        expect(usageTokens(ctx)).toEqual(["Bearer new"])
        const saved = JSON.parse(ctx.host.fs.readText(FILE))
        expect(saved.claudeAiOauth).toMatchObject({
          accessToken: "new", refreshToken: "r2", scopes: ["user:inference", "user:profile"],
        })
        expect(saved.mcpOAuth).toEqual({ github: { accessToken: "mcp" } })
        expect(ctx.host.claudeCode.renewLogin).not.toHaveBeenCalled()
      })

      it("keeps the stored permissions when the server names none", async () => {
        const ctx = setup(granted())
        await probe(ctx)
        expect(JSON.parse(ctx.host.fs.readText(FILE)).claudeAiOauth.scopes).toEqual(SCOPES)
      })

      it("leaves a token that is about to expire alone", async () => {
        const ctx = setup(granted(), 60_000)
        await probe(ctx)
        expect(renewals(ctx)).toHaveLength(0)
        expect(usageTokens(ctx)).toEqual(["Bearer old"])
      })

      it("takes the login of a Claude Code using that folder instead of renewing an expired one", async () => {
        const ctx = setup(granted())
        const readText = ctx.host.fs.readText
        let reads = 0
        ctx.host.fs.readText = (path) => {
          // Claude Code renews the login right after the probe's first read.
          if (path === FILE && ++reads === 2) ctx.host.fs.writeText(FILE, login("renewed", "r2", 8 * HOUR))
          return readText(path)
        }
        await probe(ctx)
        expect(renewals(ctx)).toHaveLength(0)
        expect(usageTokens(ctx)).toEqual(["Bearer renewed"])
      })

      it("uses that Claude Code's new login when it renewed first", async () => {
        const ctx = setup((c) => {
          c.host.fs.writeText(FILE, login("renewed", "r2", 8 * HOUR))
          return { status: 400, bodyText: JSON.stringify({ error: "invalid_grant" }) }
        })
        expect(used(await probe(ctx), "Weekly")).toBe(40)
        expect(usageTokens(ctx)).toEqual(["Bearer renewed"])
      })
    })
  })

  it("handles malformed ccusage payload shape as runner_failed", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "   " } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })
    ctx.host.ccusage.query = vi.fn(() => ({ status: "ok", data: {} }))

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)
    expect(result.plan).toBeNull()
    expect(result.lines.find((line) => line.label === "Session")).toBeTruthy()
    expect(result.lines.find((line) => line.label === "Today")).toBeUndefined()
  })

  it("throws usage request failed after refresh when retry errors", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() + 60_000,
        },
      })

    let usageCalls = 0
    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/api/oauth/usage")) {
        usageCalls += 1
        if (usageCalls === 1) return { status: 401, bodyText: "" }
        throw new Error("boom")
      }
      return { status: 200, bodyText: JSON.stringify({ access_token: "token2", expires_in: 3600 }) }
    })

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Usage request failed after refresh")
  })

  it("throws usage request failed when retryOnceOnAuth throws a non-string error", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() + 60_000,
        },
      })

    ctx.util.retryOnceOnAuth = () => {
      throw new Error("network blew up")
    }

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Usage request failed. Check your connection.")
  })

  it("throws token expired when refresh response cannot be parsed", async () => {
    const ctx = makeCtx()
    asExtraAccount(ctx)
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({
        claudeAiOauth: {
          accessToken: "token",
          refreshToken: "refresh",
          expiresAt: Date.now() - 1,
        },
      })

    ctx.host.http.request.mockImplementation((opts) => {
      if (String(opts.url).includes("/v1/oauth/token")) {
        return { status: 400, bodyText: "not-json" }
      }
      return { status: 500, bodyText: "" }
    })

    const plugin = await loadPlugin()
    expect(() => plugin.probe(ctx)).toThrow("Token expired")
  })

  describe("token usage: ccusage integration", () => {
    const CRED_JSON = JSON.stringify({ claudeAiOauth: { accessToken: "tok", subscriptionType: "pro" } })
    const USAGE_RESPONSE = JSON.stringify({
      five_hour: { utilization: 30, resets_at: "2099-01-01T00:00:00.000Z" },
      seven_day: { utilization: 50, resets_at: "2099-01-01T00:00:00.000Z" },
    })

    function makeProbeCtx({ ccusageResult = { status: "runner_failed" } } = {}) {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => CRED_JSON
      ctx.host.http.request.mockReturnValue({ status: 200, bodyText: USAGE_RESPONSE })
      ctx.host.ccusage.query = vi.fn(() => ccusageResult)
      return ctx
    }

    function okUsage(daily) {
      return { status: "ok", data: { daily: daily } }
    }

    function localDayKey(date) {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, "0")
      const day = String(date.getDate()).padStart(2, "0")
      return year + "-" + month + "-" + day
    }

    function localCompactDayKey(date) {
      const year = String(date.getFullYear())
      const month = String(date.getMonth() + 1).padStart(2, "0")
      const day = String(date.getDate()).padStart(2, "0")
      return year + month + day
    }

    it("omits token lines when ccusage reports no_runner", async () => {
      const ctx = makeProbeCtx({ ccusageResult: { status: "no_runner" } })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      expect(result.lines.find((l) => l.label === "Today")).toBeUndefined()
      expect(result.lines.find((l) => l.label === "Yesterday")).toBeUndefined()
      expect(result.lines.find((l) => l.label === "Last 30 Days")).toBeUndefined()
    })

    it("rate-limit lines still appear when ccusage reports runner_failed", async () => {
      const ctx = makeProbeCtx({ ccusageResult: { status: "runner_failed" } })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      expect(result.lines.find((l) => l.label === "Session")).toBeTruthy()
      expect(result.lines.find((l) => l.label === "Today")).toBeUndefined()
      expect(result.lines.find((l) => l.label === "Yesterday")).toBeUndefined()
    })

    it("adds Today line when ccusage returns today's data", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayKey, inputTokens: 100, outputTokens: 50, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 150, totalCost: 0.75 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.type).toBe("text")
      expect(todayLine.value).toContain("150 tokens")
      expect(todayLine.value).toContain("$0.75")
    })

    it("shows the share of the 30 days' input read from the prompt cache", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
          { date: todayKey, inputTokens: 100, outputTokens: 50, cacheCreationTokens: 300, cacheReadTokens: 1600, totalTokens: 2050 },
          { date: "2026-01-01", inputTokens: 0, outputTokens: 10, cacheCreationTokens: 0, cacheReadTokens: 2000, totalTokens: 2010 },
        ]),
      })
      const result = (await loadPlugin()).probe(ctx)
      // 3600 of 4000 input tokens were cache reads.
      expect(result.lines.find((l) => l.label === "Cache Hit Rate")).toMatchObject({ type: "text", value: "90%" })

      const noInput = makeProbeCtx({ ccusageResult: okUsage([{ date: todayKey, outputTokens: 5, totalTokens: 5 }]) })
      expect((await loadPlugin()).probe(noInput).lines.find((l) => l.label === "Cache Hit Rate")).toBeUndefined()
    })

    it("adds Yesterday line when ccusage returns yesterday's data", async () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayKey = localDayKey(yesterday)
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: yesterdayKey, inputTokens: 80, outputTokens: 40, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 120, totalCost: 0.6 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const yesterdayLine = result.lines.find((l) => l.label === "Yesterday")
      expect(yesterdayLine).toBeTruthy()
      expect(yesterdayLine.value).toContain("120 tokens")
      expect(yesterdayLine.value).toContain("$0.60")
    })

    it("matches locale-formatted dates for today and yesterday (regression)", async () => {
      const now = new Date()
      const monthToday = now.toLocaleString("en-US", { month: "short" })
      const dayToday = String(now.getDate()).padStart(2, "0")
      const yearToday = now.getFullYear()
      const todayLabel = monthToday + " " + dayToday + ", " + yearToday

      const yesterday = new Date(now.getTime())
      yesterday.setDate(yesterday.getDate() - 1)
      const monthYesterday = yesterday.toLocaleString("en-US", { month: "short" })
      const dayYesterday = String(yesterday.getDate()).padStart(2, "0")
      const yearYesterday = yesterday.getFullYear()
      const yesterdayLabel = monthYesterday + " " + dayYesterday + ", " + yearYesterday

      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayLabel, inputTokens: 100, outputTokens: 50, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 150, totalCost: 0.75 },
            { date: yesterdayLabel, inputTokens: 80, outputTokens: 40, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 120, totalCost: 0.6 },
          ]),
      })

      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)

      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).toContain("150 tokens")
      expect(todayLine.value).toContain("$0.75")

      const yesterdayLine = result.lines.find((l) => l.label === "Yesterday")
      expect(yesterdayLine).toBeTruthy()
      expect(yesterdayLine.value).toContain("120 tokens")
      expect(yesterdayLine.value).toContain("$0.60")
    })

    it("matches UTC timestamp day keys at month boundary (regression)", async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 2, 1, 12, 0, 0))
      try {
        const ctx = makeProbeCtx({
          ccusageResult: okUsage([
              { date: "2026-03-01T12:00:00Z", inputTokens: 10, outputTokens: 0, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 10, totalCost: 0.1 },
            ]),
        })
        const plugin = await loadPlugin()
        const result = plugin.probe(ctx)
        const todayLine = result.lines.find((l) => l.label === "Today")
        expect(todayLine).toBeTruthy()
        expect(todayLine.value).toContain("10 tokens")
      } finally {
        vi.useRealTimers()
      }
    })

    it("matches UTC+9 timestamp day keys at month boundary (regression)", async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 2, 1, 12, 0, 0))
      try {
        const ctx = makeProbeCtx({
          ccusageResult: okUsage([
              { date: "2026-03-01T00:30:00+09:00", inputTokens: 20, outputTokens: 0, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 20, totalCost: 0.2 },
            ]),
        })
        const plugin = await loadPlugin()
        const result = plugin.probe(ctx)
        const todayLine = result.lines.find((l) => l.label === "Today")
        expect(todayLine).toBeTruthy()
        expect(todayLine.value).toContain("20 tokens")
      } finally {
        vi.useRealTimers()
      }
    })

    it("matches UTC-8 timestamp day keys at day boundary (regression)", async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2026, 2, 1, 12, 0, 0))
      try {
        const ctx = makeProbeCtx({
          ccusageResult: okUsage([
              { date: "2026-03-01T23:30:00-08:00", inputTokens: 30, outputTokens: 0, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 30, totalCost: 0.3 },
            ]),
        })
        const plugin = await loadPlugin()
        const result = plugin.probe(ctx)
        const todayLine = result.lines.find((l) => l.label === "Today")
        expect(todayLine).toBeTruthy()
        expect(todayLine.value).toContain("30 tokens")
      } finally {
        vi.useRealTimers()
      }
    })

    it("adds Last 30 Days line summing all daily entries", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayKey, inputTokens: 100, outputTokens: 50, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 150, totalCost: 0.5 },
            { date: "2026-02-01", inputTokens: 200, outputTokens: 100, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 300, totalCost: 1.0 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const last30 = result.lines.find((l) => l.label === "Last 30 Days")
      expect(last30).toBeTruthy()
      expect(last30.value).toContain("450 tokens")
      expect(last30.value).toContain("$1.50")
    })

    it("shows No data for days ccusage did not report instead of fabricated zeros (regression for upstream #746)", async () => {
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: "2026-02-01", inputTokens: 500, outputTokens: 100, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 600, totalCost: 2.0 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).toBe("No data")
      const yesterdayLine = result.lines.find((l) => l.label === "Yesterday")
      expect(yesterdayLine).toBeTruthy()
      expect(yesterdayLine.value).toBe("No data")
      const last30 = result.lines.find((l) => l.label === "Last 30 Days")
      expect(last30).toBeTruthy()
      expect(last30.value).toContain("600 tokens")
    })

    it("shows No data for Today/Yesterday when ccusage returns ok with empty daily array", async () => {
      const ctx = makeProbeCtx({ ccusageResult: okUsage([]) })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).toBe("No data")
      const yesterdayLine = result.lines.find((l) => l.label === "Yesterday")
      expect(yesterdayLine).toBeTruthy()
      expect(yesterdayLine.value).toBe("No data")
      expect(result.lines.find((l) => l.label === "Last 30 Days")).toBeUndefined()
    })

    it("omits cost when totalCost is null", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayKey, inputTokens: 500, outputTokens: 100, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 600, totalCost: null },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).not.toContain("$")
      expect(todayLine.value).toContain("600 tokens")
    })

    it("shows empty Today state when today's totals are zero (regression)", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayKey, inputTokens: 0, outputTokens: 0, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 0, totalCost: 0 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).toContain("$0.00")
      expect(todayLine.value).toContain("0 tokens")
    })

    it("shows empty Yesterday state when yesterday's totals are zero (regression)", async () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayKey = localDayKey(yesterday)
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: yesterdayKey, inputTokens: 0, outputTokens: 0, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 0, totalCost: 0 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const yesterdayLine = result.lines.find((l) => l.label === "Yesterday")
      expect(yesterdayLine).toBeTruthy()
      expect(yesterdayLine.value).toContain("$0.00")
      expect(yesterdayLine.value).toContain("0 tokens")
    })

    it("queries ccusage on each probe", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayKey, inputTokens: 100, outputTokens: 50, cacheCreationTokens: 0, cacheReadTokens: 0, totalTokens: 150, totalCost: 0.5 },
          ]),
      })
      const plugin = await loadPlugin()
      plugin.probe(ctx)
      plugin.probe(ctx)
      expect(ctx.host.ccusage.query).toHaveBeenCalledTimes(2)
    })

    it("queries ccusage with a 31-day inclusive since window", async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date("2026-02-20T16:00:00.000Z"))
      try {
        const ctx = makeProbeCtx({ ccusageResult: okUsage([]) })
        const plugin = await loadPlugin()
        plugin.probe(ctx)
        expect(ctx.host.ccusage.query).toHaveBeenCalled()

        const firstCall = ctx.host.ccusage.query.mock.calls[0][0]
        const since = new Date()
        since.setDate(since.getDate() - 30)
        expect(firstCall.since).toBe(localCompactDayKey(since))
      } finally {
        vi.useRealTimers()
      }
    })

    it("matches compact day keys and falls back from invalid totalCost to costUSD", async () => {
      const today = new Date()
      const todayKey = localCompactDayKey(today)
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
          {
            date: todayKey,
            inputTokens: 100,
            outputTokens: 50,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
            totalTokens: 150,
            totalCost: "not-a-number",
            costUSD: 0.25,
          },
        ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).toContain("150 tokens")
      expect(todayLine.value).toContain("$0.25")
    })

    it("includes cache tokens in total", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
            { date: todayKey, inputTokens: 100, outputTokens: 50, cacheCreationTokens: 200, cacheReadTokens: 300, totalTokens: 650, totalCost: 1.0 },
          ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      expect(todayLine).toBeTruthy()
      expect(todayLine.value).toContain("650 tokens")
    })

    it("formats compact token values with decimal and rounded K suffixes", async () => {
      const todayKey = localDayKey(new Date())
      const ctx = makeProbeCtx({
        ccusageResult: okUsage([
          {
            date: todayKey,
            inputTokens: 0,
            outputTokens: 0,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
            totalTokens: 1500,
            totalCost: 0.5,
          },
          {
            date: "2026-02-01",
            inputTokens: 0,
            outputTokens: 0,
            cacheCreationTokens: 0,
            cacheReadTokens: 0,
            totalTokens: 10500,
            totalCost: 1.5,
          },
        ]),
      })
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      const todayLine = result.lines.find((l) => l.label === "Today")
      const last30 = result.lines.find((l) => l.label === "Last 30 Days")
      expect(todayLine.value).toContain("1.5K tokens")
      expect(last30.value).toContain("12K tokens")
    })
  })

  it("parses an HTTP-date Retry-After on 429", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-14T10:00:00.000Z"))
    try {
      const ctx = makeCtx()
      ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
      ctx.host.fs.exists = () => true
      ctx.host.http.request.mockReturnValue({
        status: 429,
        bodyText: "",
        headers: { "Retry-After": "Tue, 14 Apr 2026 10:15:00 GMT" },
      })
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Rate limited by Anthropic, retry in ~15m")
    } finally {
      vi.useRealTimers()
    }
  })

  it("logs loudly and still probes when credential fingerprint hashing throws", async () => {
    const ctx = makeCtx()
    ctx.host.crypto.sha256Hex.mockImplementation(() => {
      throw new Error("hash backend unavailable")
    })
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () =>
      JSON.stringify({ claudeAiOauth: { accessToken: "token", subscriptionType: "pro" } })
    ctx.host.http.request.mockReturnValue({
      status: 200,
      bodyText: JSON.stringify({
        five_hour: { utilization: 10, resets_at: "2099-01-01T00:00:00.000Z" },
      }),
    })

    const plugin = await loadPlugin()
    const result = plugin.probe(ctx)

    // The failure is surfaced (no silent catch), the probe still works, and without a hash the
    // live-plan cache is skipped so the raw token pair never reaches disk.
    expect(result.lines.find((l) => l.label === "Session")).toBeTruthy()
    expect(ctx.host.log.error).toHaveBeenCalledWith(
      expect.stringContaining("credential fingerprint hashing failed")
    )
    expect(ctx.host.fs.writeText).not.toHaveBeenCalledWith(expect.stringContaining("live-plan.json"), expect.anything())
  })

  it("declares Status badge, Fable (overview, below Weekly) and Rate Limit Resets (detail) in the manifest", () => {
    // The overview page filters runtime lines to manifest overview-scope labels, so the
    // not-logged-in / no-usage-data Status badge must be declared with scope "overview" or those
    // cards render a silent blank (regression for upstream #849). Fable is always visible directly
    // below Weekly (upstream #1141).
    const manifest = JSON.parse(readFileSync("plugins/claude/plugin.json", "utf8"))
    expect(manifest.lines).toContainEqual({ type: "badge", label: "Status", scope: "overview" })
    expect(manifest.lines).toContainEqual({ type: "progress", label: "Fable", scope: "overview" })
    expect(manifest.lines).toContainEqual({ type: "text", label: "Rate Limit Resets", scope: "detail" })
    const labels = manifest.lines.map((line) => line.label)
    expect(labels.indexOf("Fable")).toBe(labels.indexOf("Weekly") + 1)
  })

  describe("live plan from /api/oauth/profile (regression for upstream #1258)", () => {
    const STORED = JSON.stringify({
      claudeAiOauth: { accessToken: "token", subscriptionType: "max", rateLimitTier: "default_claude_max_5x" },
    })
    const profileResponse = (organization) =>
      okUsageResponse({ account: { uuid: "acc" }, organization: organization })
    const routeRequests = (ctx, profile) =>
      ctx.host.http.request.mockImplementation((opts) =>
        String(opts.url).includes("/api/oauth/profile")
          ? profile()
          : okUsageResponse({ five_hour: { utilization: 10, resets_at: null } })
      )
    const profileCalls = (ctx) =>
      ctx.host.http.request.mock.calls.filter((call) => String(call[0]?.url).includes("/api/oauth/profile"))

    it("shows the upgraded plan instead of the stale stored one", async () => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => STORED
      routeRequests(ctx, () =>
        profileResponse({ uuid: "org", organization_type: "claude_max", rate_limit_tier: "default_claude_max_20x" })
      )
      const result = (await loadPlugin()).probe(ctx)
      expect(result.plan).toBe("Ultra")
      expect(profileCalls(ctx)[0][0].headers.Authorization).toBe("Bearer token")
    })

    it("shows the name the profile gives the plan, whatever the tier", async () => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => STORED
      routeRequests(ctx, () =>
        profileResponse({ organization_type: "claude_team", rate_limit_tier: "default_claude_max_5x", plan_display_name: " Team Premium " })
      )
      expect((await loadPlugin()).probe(ctx).plan).toBe("Team Premium")

      const longest = makeCtx()
      longest.host.fs.exists = () => true
      longest.host.fs.readText = () => STORED
      routeRequests(longest, () => profileResponse({ plan_display_name: "x".repeat(40) }))
      expect((await loadPlugin()).probe(longest).plan).toBe("x".repeat(40))
    })

    it("names the plan itself when the profile's name can't be shown", async () => {
      for (const name of ["", "   ", "x".repeat(41), "Ultra\u0007", "Ultra\u007f", "Ultra\u0085", 20, null]) {
        const ctx = makeCtx()
        ctx.host.fs.exists = () => true
        ctx.host.fs.readText = () => STORED
        routeRequests(ctx, () =>
          profileResponse({ organization_type: "claude_max", rate_limit_tier: "default_claude_max_20x", plan_display_name: name })
        )
        expect((await loadPlugin()).probe(ctx).plan, JSON.stringify(name)).toBe("Ultra")
      }
    })

    it("looks a plan kept under the earlier names up again", async () => {
      const KEPT = "/tmp/openusage-test/plugin/live-plan.json"
      const ctx = makeCtx()
      ctx.host.fs.writeText("~/.claude/.credentials.json", STORED)
      routeRequests(ctx, () => profileResponse({ organization_type: "claude_max", rate_limit_tier: "default_claude_max_20x" }))
      ;(await loadPlugin()).probe(ctx)
      // As 0.8.2 and earlier kept it.
      const fingerprint = JSON.parse(ctx.host.fs.readText(KEPT)).fingerprint
      ctx.host.fs.writeText(KEPT, JSON.stringify({ fingerprint: fingerprint, plan: "Max 20x" }))
      // A probe inside the read gap asks nothing: the login's plan shows, never the kept old name.
      expect((await loadPlugin()).probe(ctx).plan).toBe("Max")
      expect(profileCalls(ctx)).toHaveLength(1)
      ageLastRead(ctx)
      expect((await loadPlugin()).probe(ctx).plan).toBe("Ultra")
      expect(profileCalls(ctx)).toHaveLength(2)
    })

    it("falls back to stored fields the profile omits", async () => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => STORED
      routeRequests(ctx, () => profileResponse({ uuid: "org", rate_limit_tier: "default_claude_max_20x" }))
      expect((await loadPlugin()).probe(ctx).plan).toBe("Ultra")
    })

    it("keeps the stored plan and the usage lines when the profile lookup fails", async () => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => STORED
      routeRequests(ctx, () => {
        throw new Error("network down")
      })
      const result = (await loadPlugin()).probe(ctx)
      expect(result.plan).toBe("Max")
      expect(result.lines.find((l) => l.label === "Session")?.used).toBe(10)
      expect(ctx.host.log.warn).toHaveBeenCalledWith(expect.stringContaining("live plan lookup failed"))
    })

    it("looks the profile up at most once per token, even after a failure", async () => {
      const ctx = makeCtx()
      ctx.host.fs.writeText("~/.claude/.credentials.json", STORED)
      routeRequests(ctx, () => ({ status: 500, bodyText: "" }))
      ;(await loadPlugin()).probe(ctx)
      ageLastRead(ctx)
      const result = (await loadPlugin()).probe(ctx) // fresh runtime: only pluginDataDir carries over
      expect(ctx.host.fs.readText("/tmp/openusage-test/plugin/live-plan.json")).toContain('"plan":null')
      expect(usageRequestCount(ctx)).toBe(2)
      expect(profileCalls(ctx)).toHaveLength(1)
      expect(result.plan).toBe("Max")
    })

    it("skips the profile lookup when the usage fetch is rate limited", async () => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => STORED
      ctx.host.http.request.mockReturnValue({ status: 429, bodyText: "", headers: {} })
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Rate limited")
      expect(profileCalls(ctx)).toHaveLength(0)
    })
  })

  describe("Rate Limit Resets from cedar_ember (upstream #1290)", () => {
    const probeWith = async (body) => {
      const ctx = makeCtx()
      ctx.host.fs.exists = () => true
      ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
      ctx.host.http.request.mockReturnValue(okUsageResponse(body))
      const result = (await loadPlugin()).probe(ctx)
      return { ctx, line: result.lines.find((l) => l.label === "Rate Limit Resets") }
    }

    it("polls plain usage and asks for grants with Claude Code's own request (upstream #1367)", async () => {
      const { ctx } = await probeWith({})
      const urls = ctx.host.http.request.mock.calls.map((c) => String(c[0].url)).filter((u) => u.includes("/usage"))
      expect(urls).toEqual([
        "https://api.anthropic.com/api/oauth/usage",
        "https://api.anthropic.com/api/oauth/usage?cedar_ember=1&skip_spend=1",
      ])
    })

    describe("hourly grants check", () => {
      const GRANTS = { eligible: true, grants: [{ resets_left: 1, ends_at: "2099-01-01T00:00:00Z" }] }
      const CACHE = "/tmp/openusage-test/plugin/reset-grants.json"
      const setup = (grantsResponse) => {
        const ctx = makeCtx()
        ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "token" } }))
        ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
        ctx.host.http.request.mockImplementation((opts) =>
          isGrantsCheck(opts.url)
            ? grantsResponse()
            : okUsageResponse({ five_hour: { utilization: 10, resets_at: null } })
        )
        return ctx
      }
      const probe = async (ctx) => {
        ageLastRead(ctx) // each probe is a poll later
        const result = (await loadPlugin()).probe(ctx) // fresh runtime: only pluginDataDir carries over
        return { session: result.lines.find((l) => l.label === "Session"), resets: result.lines.find((l) => l.label === "Rate Limit Resets") }
      }
      const ageCache = (ctx, ms) => {
        const cached = JSON.parse(ctx.host.fs.readText(CACHE))
        ctx.host.fs.writeText(CACHE, JSON.stringify({ ...cached, checkedAt: cached.checkedAt - ms, answeredAt: cached.answeredAt - ms }))
      }

      it("asks once an hour and shows the last answer in between", async () => {
        const ctx = setup(() => okUsageResponse({ cedar_ember: GRANTS }))
        expect((await probe(ctx)).resets?.value).toBe("1 available")
        expect((await probe(ctx)).resets?.value).toBe("1 available")
        expect(usageRequestCount(ctx)).toBe(2)
        expect(grantsCheckCount(ctx)).toBe(1)

        ageCache(ctx, 60 * 60 * 1000)
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(2)
      })

      it("keeps the last answer and the bars when a check fails, and waits an hour to retry", async () => {
        let grantsResponse = () => okUsageResponse({ cedar_ember: GRANTS })
        const ctx = setup(() => grantsResponse())
        await probe(ctx)
        ageCache(ctx, 60 * 60 * 1000)
        grantsResponse = () => ({ status: 429, bodyText: "", headers: { "retry-after": "3000" } })

        const failed = await probe(ctx)
        expect(failed.session?.used).toBe(10)
        expect(failed.resets?.value).toBe("1 available")
        expect(ctx.host.log.warn).toHaveBeenCalledWith(expect.stringContaining("reset grants check failed (status=429)"))
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(2)
      })

      it("shares the plain usage poll's 429 gate: Anthropic's penalty covers the whole account", async () => {
        const ctx = setup(() => okUsageResponse({ cedar_ember: GRANTS }))
        await probe(ctx)
        const calls = ctx.host.http.request.mock.calls.map(([opts]) => opts)
        expect(calls.find((opts) => isGrantsCheck(opts.url)).gateScope).toBeUndefined()
        expect(calls.find((opts) => isUsagePoll(opts.url)).gateScope).toBeUndefined()
      })

      it("asks an account without grants once a day, and hourly while a limit is reached", async () => {
        let session = 10
        const ctx = makeCtx()
        ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "token" } }))
        ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
        ctx.host.http.request.mockImplementation((opts) =>
          isGrantsCheck(opts.url)
            ? okUsageResponse({ cedar_ember: { eligible: false, ineligible_reason: "no_grant", grants: [] } })
            : okUsageResponse({ five_hour: { utilization: session, resets_at: null } })
        )
        expect((await probe(ctx)).resets?.value).toBe("0 available")
        ageCache(ctx, 23 * 60 * 60 * 1000)
        expect((await probe(ctx)).resets?.value).toBe("0 available")
        expect(grantsCheckCount(ctx)).toBe(1)

        session = 100
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(2)
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(2)

        session = 10
        ageCache(ctx, 23 * 60 * 60 * 1000)
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(2)
        ageCache(ctx, 60 * 60 * 1000)
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(3)
      })

      describe("Claude Code's own note of an unused reset", () => {
        const NONE = { eligible: false, ineligible_reason: "no_grant", grants: [] }
        const claudeCodeSaw = (ctx, note) =>
          ctx.host.fs.writeText("~/.claude.json", JSON.stringify({
            oauthAccount: { accountUuid: "acc-1" },
            unusedLimitResetStatusCache: { accountUuid: "acc-1", holdsUnusedReset: true, ...note },
          }))
        const askedAt = (ctx) => JSON.parse(ctx.host.fs.readText(CACHE)).checkedAt

        const HOUR = 60 * 60 * 1000

        it("asks again when the note is newer than a kept 'none', instead of a day later", async () => {
          let grants = NONE
          const ctx = setup(() => okUsageResponse({ cedar_ember: grants }))
          expect((await probe(ctx)).resets?.value).toBe("0 available")
          const asked = askedAt(ctx)
          ageCache(ctx, 2 * HOUR) // the kept "none" is from 2 hours ago
          grants = GRANTS

          for (const note of [
            { checkedAt: asked - 3 * HOUR }, // older than the kept answer
            { checkedAt: asked - 2 * HOUR }, // as old
            { checkedAt: String(asked - HOUR) },
            { checkedAt: asked + 7 * 24 * HOUR }, // ahead of this PC's clock: it would stay newer
            { checkedAt: asked - HOUR, holdsUnusedReset: false },
            { checkedAt: asked - HOUR, accountUuid: "acc-2" },
          ]) {
            claudeCodeSaw(ctx, note)
            await probe(ctx)
          }
          expect(grantsCheckCount(ctx)).toBe(1)

          claudeCodeSaw(ctx, { checkedAt: asked - HOUR })
          expect((await probe(ctx)).resets?.value).toBe("1 available")
          expect(grantsCheckCount(ctx)).toBe(2)
        })

        it("still waits an hour after its own check", async () => {
          const ctx = setup(() => okUsageResponse({ cedar_ember: NONE }))
          await probe(ctx)
          const asked = askedAt(ctx)
          ageCache(ctx, 10 * 60 * 1000)
          claudeCodeSaw(ctx, { checkedAt: asked - 5 * 60 * 1000 })
          await probe(ctx)
          expect(grantsCheckCount(ctx)).toBe(1)

          ageCache(ctx, 50 * 60 * 1000)
          await probe(ctx)
          expect(grantsCheckCount(ctx)).toBe(2)
        })

        it("tries again an hour after a check that failed, not a day after", async () => {
          let respond = () => okUsageResponse({ cedar_ember: NONE })
          const ctx = setup(() => respond())
          await probe(ctx)
          const asked = askedAt(ctx)
          ageCache(ctx, 2 * HOUR)
          claudeCodeSaw(ctx, { checkedAt: asked - HOUR })
          respond = () => ({ status: 429, bodyText: "", headers: { "retry-after": "3000" } })
          expect((await probe(ctx)).resets?.value).toBe("0 available")
          await probe(ctx)
          expect(grantsCheckCount(ctx)).toBe(2)

          respond = () => okUsageResponse({ cedar_ember: GRANTS })
          ageCache(ctx, HOUR)
          expect((await probe(ctx)).resets?.value).toBe("1 available")
          expect(grantsCheckCount(ctx)).toBe(3)
        })

        it("takes a file kept before the answer's time was noted as never answered", async () => {
          const ctx = setup(() => okUsageResponse({ cedar_ember: GRANTS }))
          const now = Date.now()
          // Its `checkedAt` can be a failed try's, later than both the answer and the note.
          ctx.host.fs.writeText(CACHE, JSON.stringify({ account: "acc-1", checkedAt: now - HOUR, block: NONE }))
          claudeCodeSaw(ctx, { checkedAt: now - 2 * HOUR })
          expect((await probe(ctx)).resets?.value).toBe("1 available")
        })
      })

      it("counts a per-model weekly limit at 100% as a limit reached", async () => {
        const ctx = makeCtx()
        ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "token" } }))
        ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
        ctx.host.http.request.mockImplementation((opts) =>
          isGrantsCheck(opts.url)
            ? okUsageResponse({ cedar_ember: { eligible: false, ineligible_reason: "no_grant", grants: [] } })
            : okUsageResponse({
              five_hour: { utilization: 10, resets_at: null },
              limits: [{ kind: "weekly_scoped", percent: "100", scope: { model: { display_name: "Fable" } } }],
            })
        )
        await probe(ctx)
        ageCache(ctx, 60 * 60 * 1000)
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(2)
      })

      it("keeps the bars and skips grants when the account file can't be read", async () => {
        const ctx = setup(() => okUsageResponse({ cedar_ember: GRANTS }))
        const readText = ctx.host.fs.readText
        ctx.host.fs.readText = (path) => {
          if (path === "~/.claude.json") throw new Error("permission denied")
          return readText(path)
        }
        const result = await probe(ctx)
        expect(result.session?.used).toBe(10)
        expect(result.resets).toBeUndefined()
        expect(grantsCheckCount(ctx)).toBe(0)
      })

      it("tells logins apart by their token pair when .claude.json has no account id", async () => {
        const ctx = setup(() => okUsageResponse({ cedar_ember: GRANTS }))
        ctx.host.fs.writeText("~/.claude.json", "{}")
        await probe(ctx)
        await probe(ctx)
        expect(grantsCheckCount(ctx)).toBe(1)

        ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "other" } }))
        ctx.host.http.request.mockImplementation((opts) =>
          isGrantsCheck(opts.url) ? okUsageResponse({ cedar_ember: null }) : okUsageResponse({})
        )
        expect((await probe(ctx)).resets).toBeUndefined()
        expect(grantsCheckCount(ctx)).toBe(2)
      })

      it("asks again for another account instead of showing the previous one's grants", async () => {
        const ctx = setup(() => okUsageResponse({ cedar_ember: GRANTS }))
        await probe(ctx)
        ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-2" } }))
        ctx.host.http.request.mockImplementation((opts) =>
          isGrantsCheck(opts.url) ? okUsageResponse({ cedar_ember: null }) : okUsageResponse({})
        )
        expect((await probe(ctx)).resets).toBeUndefined()
        expect(grantsCheckCount(ctx)).toBe(2)
      })
    })

    it("counts each remaining reset, skipping spent and lapsed grants", async () => {
      const { line } = await probeWith({
        cedar_ember: {
          eligible: true,
          grants: [
            { id: "launch", resets_left: 1, ends_at: "2099-10-22T16:00:00+00:00" },
            { id: "other", resets_left: "2", ends_at: "2099-10-01T00:00:00+00:00" },
            { id: "no-deadline", resets_left: 1, ends_at: null },
            { id: "spent", resets_left: 0, ends_at: "2099-10-05T00:00:00+00:00" },
            { id: "lapsed", resets_left: 1, ends_at: "2020-09-01T00:00:00+00:00" },
          ],
        },
      })
      expect(line).toMatchObject({ type: "text", label: "Rate Limit Resets", value: "4 available" })
      expect(line.resetCredits).toHaveLength(3)
      expect(line.resetCredits[0]).toEqual({ count: 1, expiresAt: "2099-10-22T16:00:00.000Z" })
    })

    it("excludes paused and explicitly unusable grants", async () => {
      const { line } = await probeWith({ cedar_ember: { eligible: true, grants: [
        { resets_left: 2, paused: true }, { resets_left: 1, usable_now: false },
        { resets_left: 1, usable_now: true, ends_at: "2099-01-01T00:00:00Z" },
      ] } })
      expect(line.value).toBe("1 available")
      expect(line.resetCredits).toEqual([{ count: 1, expiresAt: "2099-01-01T00:00:00.000Z" }])
    })

    it("says what each grant resets, a Fable reset apart from a weekly one", async () => {
      const { line } = await probeWith({ cedar_ember: { eligible: true, grants: [
        // The two shapes Anthropic sent after the Fable 5.2 launch.
        { resets_left: 1, type: "weekly", clears: ["seven_day", "seven_day_overage_included"], gives_back_weekly: false },
        { resets_left: 1, type: "full", clears: ["seven_day_overage_included"], gives_back_weekly: true },
        // Without a type, by what it clears.
        { resets_left: 1, clears: ["five_hour"] },
        { resets_left: 1, clears: ["seven_day", "seven_day_opus"] },
        { resets_left: 1, clears: ["five_hour", "seven_day"] },
        { resets_left: 1, type: "something new" },
        { resets_left: 1 },
        // Its type names it before what it clears does; nothing usable names nothing.
        { resets_left: 1, type: "weekly", clears: ["five_hour"] },
        { resets_left: 1, clears: [] },
        { resets_left: 1, clears: "five_hour" },
      ] } })
      expect(line.value).toBe("10 available")
      expect(line.resetCredits.map((credit) => credit.kind)).toEqual([
        "weekly", "fable", "session", "weekly", "full", undefined, undefined, "weekly", undefined, undefined,
      ])
    })

    it("reads 0 available for an ineligible account", async () => {
      const { line } = await probeWith({
        cedar_ember: { eligible: false, ineligible_reason: "tier", grants: [{ resets_left: 1 }] },
      })
      expect(line?.value).toBe("0 available")
    })

    it("emits no row when the block is missing or null", async () => {
      expect((await probeWith({ cedar_ember: null })).line).toBeUndefined()
      expect((await probeWith({ five_hour: { utilization: 3 } })).line).toBeUndefined()
    })
  })

  describe("Claude Code's status line (statusline.json, posted by the app's bridge)", () => {
    const DIR = "/tmp/openusage-test/plugin"
    const RESETS = "2099-01-01T00:00:00.000Z"
    const FABLE = { kind: "weekly_scoped", group: "weekly", percent: 40, resets_at: RESETS, scope: { model: { display_name: "Fable" } } }
    const API = { five_hour: { utilization: 5, resets_at: RESETS }, seven_day: { utilization: 10, resets_at: RESETS }, limits: [FABLE] }
    const LIVE = { fiveHour: { usedPercent: 17.4, resetsAtMs: Date.parse(RESETS) }, sevenDay: { usedPercent: 19, resetsAtMs: Date.parse(RESETS) } }

    const probe = async (ctx) => {
      const result = (await loadPlugin()).probe(ctx)
      const used = (label) => result.lines.find((l) => l.label === label)?.used
      return { session: used("Session"), weekly: used("Weekly"), fable: used("Fable") }
    }
    // A first probe reads the endpoint, which keeps its answer for the status line to go over.
    const setup = async (api = API) => {
      const ctx = makeCtx()
      ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "token" } }))
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
      ctx.host.http.request.mockImplementation(() => okUsageResponse(api))
      await probe(ctx)
      expect(usageRequestCount(ctx)).toBe(1)
      return ctx
    }
    // A snapshot counts only once the probe has seen the current login (account-seen.json).
    const postStatusLine = (ctx, ageMs, windows = LIVE) => {
      const seen = JSON.parse(ctx.host.fs.readText(DIR + "/account-seen.json"))
      ctx.host.fs.writeText(DIR + "/account-seen.json", JSON.stringify({ ...seen, since: Date.now() - 60 * 60_000 }))
      ctx.host.fs.writeText(DIR + "/statusline.json", JSON.stringify({ capturedAt: Date.now() - ageMs, ...windows }))
    }
    const ageLastAnswer = (ctx, ms) => {
      const saved = JSON.parse(ctx.host.fs.readText(DIR + "/last-usage.json"))
      ctx.host.fs.writeText(DIR + "/last-usage.json", JSON.stringify({ ...saved, at: saved.at - ms }))
    }

    it("lays its windows over the last answer without reading the usage endpoint", async () => {
      const ctx = await setup()
      postStatusLine(ctx, 60_000)
      expect(await probe(ctx)).toEqual({ session: 17, weekly: 19, fable: 40 })
      expect(usageRequestCount(ctx)).toBe(1)
      // Live numbers, not a kept answer.
      expect((await loadPlugin()).probe(ctx).staleSince).toBeUndefined()
    })

    it("still reads the endpoint every 30 minutes for the rows it lacks", async () => {
      const ctx = await setup()
      postStatusLine(ctx, 60_000)
      ageLastAnswer(ctx, 30 * 60_000)
      expect((await probe(ctx)).session).toBe(5)
      expect(usageRequestCount(ctx)).toBe(2)
    })

    it("shows it instead of the rate limit error", async () => {
      const ctx = await setup()
      postStatusLine(ctx, 60_000)
      ageLastAnswer(ctx, 2 * 60 * 60_000)
      ctx.host.http.request.mockImplementation(() => ({ status: 429, bodyText: "", headers: { "retry-after": "3600" } }))
      expect(await probe(ctx)).toEqual({ session: 17, weekly: 19, fable: 40 })
    })

    it("keeps it, with its time, for 30 minutes after Claude Code goes quiet", async () => {
      const ctx = await setup()
      ageLastAnswer(ctx, 25 * 60_000)
      postStatusLine(ctx, 20 * 60_000)
      const { capturedAt } = JSON.parse(ctx.host.fs.readText(DIR + "/statusline.json"))
      expect(await probe(ctx)).toEqual({ session: 17, weekly: 19, fable: 40 })
      expect((await loadPlugin()).probe(ctx).staleSince).toBe(capturedAt)
      expect(usageRequestCount(ctx)).toBe(1)
    })

    it("shows an answer read after its last post over it", async () => {
      const ctx = await setup()
      ageLastAnswer(ctx, 12 * 60_000)
      postStatusLine(ctx, 20 * 60_000)
      const { at } = JSON.parse(ctx.host.fs.readText(DIR + "/last-usage.json"))
      expect(await probe(ctx)).toEqual({ session: 5, weekly: 10, fable: 40 })
      expect((await loadPlugin()).probe(ctx).staleSince).toBe(at)
      expect(usageRequestCount(ctx)).toBe(1)
    })

    it("ignores one older than 30 minutes, or the last answer of another account", async () => {
      const ctx = await setup()
      postStatusLine(ctx, 30 * 60_000)
      ageLastRead(ctx)
      expect((await probe(ctx)).session).toBe(5)
      expect(usageRequestCount(ctx)).toBe(2)

      postStatusLine(ctx, 60_000)
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-2" } }))
      expect((await probe(ctx)).session).toBe(5)
      expect(usageRequestCount(ctx)).toBe(3)
    })

    it("never lays the previous account's snapshot over a new login", async () => {
      const ctx = await setup()
      postStatusLine(ctx, 60_000, { fiveHour: { usedPercent: 90, resetsAtMs: Date.parse(RESETS) } })
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-2" } }))
      expect((await probe(ctx)).session).toBe(5)
      ageLastRead(ctx)
      expect((await probe(ctx)).session).toBe(5)
      expect(usageRequestCount(ctx)).toBe(3)
    })

    it("shows its two rows on a 429 even before any answer was kept", async () => {
      const ctx = makeCtx()
      ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "token" } }))
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
      ctx.host.http.request.mockImplementation(() => ({ status: 429, bodyText: "", headers: { "retry-after": "3600" } }))
      await expect(probe(ctx)).rejects.toThrow("Rate limited")

      postStatusLine(ctx, 60_000)
      expect(await probe(ctx)).toEqual({ session: 17, weekly: 19, fable: undefined })
    })

    it("counts a window it leaves out as reset once the last answer's reset has passed", async () => {
      const ctx = await setup({ ...API, five_hour: { utilization: 80, resets_at: "2020-01-01T00:00:00Z" } })
      postStatusLine(ctx, 60_000, { sevenDay: LIVE.sevenDay })
      expect(await probe(ctx)).toEqual({ session: 0, weekly: 19, fable: 40 })
    })
  })

  describe("at most one read of the usage endpoint per 10 minutes", () => {
    const setup = (accountUuid = "acc-1") => {
      const ctx = makeCtx()
      ctx.host.fs.writeText("~/.claude/.credentials.json", JSON.stringify({ claudeAiOauth: { accessToken: "token" } }))
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid } }))
      ctx.host.http.request.mockImplementation(() => okUsageResponse({
        five_hour: { utilization: 30, resets_at: "2020-01-01T00:00:00Z" },
        seven_day: { utilization: 12, resets_at: "2099-01-01T00:00:00Z" },
        seven_day_sonnet: { utilization: 100, resets_at: "2020-01-01T00:00:00Z" },
        limits: [
          { kind: "weekly_scoped", group: "weekly", percent: 100, resets_at: "2020-01-01T00:00:00Z", scope: { model: { display_name: "Fable" } } },
        ],
      }))
      return ctx
    }
    const used = (result, label) => result.lines.find((l) => l.label === label)?.used

    it("shows the kept answer, with its time, to a probe within the gap (a restart, the panel, a refresh)", async () => {
      const ctx = setup()
      const first = (await loadPlugin()).probe(ctx)
      expect(first.staleSince).toBeUndefined()
      const readAt = JSON.parse(ctx.host.fs.readText("/tmp/openusage-test/plugin/last-usage.json")).at

      ageLastRead(ctx, 9 * 60 * 1000)
      const kept = (await loadPlugin()).probe(ctx)
      expect(usageRequestCount(ctx)).toBe(1)
      expect(kept.staleSince).toBe(readAt - 9 * 60 * 1000)
      expect(used(kept, "Weekly")).toBe(12)
      // Windows whose reset has passed since, per-model ones included, read as reset.
      expect(used(kept, "Session")).toBe(0)
      expect(used(kept, "Sonnet")).toBe(0)
      expect(used(kept, "Fable")).toBe(0)
    })

    it("reads again once the gap has passed, and never takes another login's answer", async () => {
      const ctx = setup()
      ;(await loadPlugin()).probe(ctx)
      ageLastRead(ctx)
      expect((await loadPlugin()).probe(ctx).staleSince).toBeUndefined()
      expect(usageRequestCount(ctx)).toBe(2)

      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-2" } }))
      ;(await loadPlugin()).probe(ctx)
      expect(usageRequestCount(ctx)).toBe(3)
    })

    it("shows it quietly while a 429 is waited out, then says so once it is 90 minutes old", async () => {
      const ctx = setup()
      ;(await loadPlugin()).probe(ctx)
      ctx.host.http.request.mockImplementation(() => ({ status: 429, bodyText: "", headers: { "retry-after": "3600" } }))
      ageLastRead(ctx, 70 * 60 * 1000)
      const readAt = JSON.parse(ctx.host.fs.readText("/tmp/openusage-test/plugin/last-usage.json")).at
      ctx.host.fs.writeText("/tmp/openusage-test/plugin/reset-grants.json", JSON.stringify({ account: "acc-1", checkedAt: 1, answeredAt: 1, block: null }))
      const held = (await loadPlugin()).probe(ctx)
      expect(held.staleSince).toBe(readAt)
      expect(used(held, "Weekly")).toBe(12)
      // The reset-grants check isn't noted as tried: it is due as soon as the wait is over.
      expect(JSON.parse(ctx.host.fs.readText("/tmp/openusage-test/plugin/reset-grants.json")).checkedAt).toBe(1)

      ageLastRead(ctx, 20 * 60 * 1000)
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Rate limited by Anthropic")
    })

    it("reads when the clock went back, or takes a status line posted since over the answer", async () => {
      const ctx = setup()
      ;(await loadPlugin()).probe(ctx)
      ageLastRead(ctx, -60 * 1000)
      expect((await loadPlugin()).probe(ctx).staleSince).toBeUndefined()
      expect(usageRequestCount(ctx)).toBe(2)

      // Posted after that read and gone quiet since: newer than the kept answer, so no read is needed.
      ageLastRead(ctx, 8 * 60 * 1000)
      ctx.host.fs.writeText("/tmp/openusage-test/plugin/statusline.json", JSON.stringify({
        capturedAt: Date.now() - 6 * 60 * 1000, fiveHour: { usedPercent: 50, resetsAtMs: Date.now() + 3600_000 },
      }))
      ctx.host.fs.writeText("/tmp/openusage-test/plugin/account-seen.json", JSON.stringify({ account: "acc-1", since: 0 }))
      expect(used((await loadPlugin()).probe(ctx), "Session")).toBe(50)
      expect(usageRequestCount(ctx)).toBe(2)
    })
  })

  it("renders Fable directly below Weekly (upstream #1141)", async () => {
    const ctx = makeCtx()
    ctx.host.fs.exists = () => true
    ctx.host.fs.readText = () => JSON.stringify({ claudeAiOauth: { accessToken: "token" } })
    ctx.host.http.request.mockReturnValue(okUsageResponse({
      five_hour: { utilization: 1, resets_at: null },
      seven_day: { utilization: 2, resets_at: null },
      seven_day_sonnet: { utilization: 3, resets_at: null },
      limits: [{ kind: "weekly_scoped", percent: 4, scope: { model: { display_name: "Fable" } } }],
    }))
    const labels = (await loadPlugin()).probe(ctx).lines.map((l) => l.label)
    expect(labels.slice(0, 4)).toEqual(["Session", "Weekly", "Fable", "Sonnet"])
  })

  describe("local spend without OAuth credentials (upstream #1138)", () => {
    const todayKey = () => {
      const d = new Date()
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
    }

    it("shows ccusage spend under a Not logged in badge instead of an error", async () => {
      const ctx = makeCtx()
      ctx.host.ccusage.query = vi.fn(() => ({
        status: "ok",
        data: { daily: [{ date: todayKey(), totalTokens: 1500, totalCost: 0.5 }] },
      }))
      const result = (await loadPlugin()).probe(ctx)
      expect(result.plan).toBeNull()
      expect(result.lines[0]).toEqual({ type: "badge", label: "Status", text: "Not logged in", color: "#f59e0b" })
      expect(result.lines.find((l) => l.label === "Today")?.value).toBe("$0.50 · 1.5K tokens")
      expect(ctx.host.http.request).not.toHaveBeenCalled()
    })

    it("still throws Not logged in when ccusage has no recorded spend", async () => {
      const ctx = makeCtx()
      ctx.host.ccusage.query = vi.fn(() => ({
        status: "ok",
        data: { daily: [{ date: todayKey(), totalTokens: 0, totalCost: 0 }] },
      }))
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
    })
  })

  describe("the Claude app's sign-in", () => {
    const APP_EXPIRED = "Claude session expired. Open Claude and sign in again."
    const appLogin = (overrides = {}) => ({
      accessToken: "app-token",
      expiresAt: Date.now() + 60 * 60 * 1000,
      subscriptionType: "max",
      rateLimitTier: "default_claude_max_20x",
      account: "acc-1",
      ...overrides,
    })
    const withApp = (ctx, ...logins) => {
      const readLogin = vi.fn()
      for (const login of logins) readLogin.mockReturnValueOnce(login && JSON.stringify(login))
      ctx.host.claudeDesktop = { readLogin }
      return readLogin
    }
    const refreshCalls = (ctx) =>
      ctx.host.http.request.mock.calls.filter((call) => String(call[0]?.url).includes("/oauth/token"))
    const usageAuth = (ctx) =>
      ctx.host.http.request.mock.calls.filter((call) => isUsagePoll(call[0]?.url)).map((call) => call[0].headers.Authorization)

    it("reads usage with the app's login when Claude Code has none", async () => {
      const ctx = makeCtx()
      withApp(ctx, appLogin())
      ctx.host.http.request.mockReturnValue(
        okUsageResponse({ five_hour: { utilization: 12, resets_at: "2099-01-01T00:00:00.000Z" } })
      )
      const plugin = await loadPlugin()
      const result = plugin.probe(ctx)
      expect(result.lines.find((line) => line.label === "Session")?.used).toBe(12)
      expect(usageAuth(ctx)).toEqual(["Bearer app-token"])
      expect(refreshCalls(ctx)).toHaveLength(0)
    })

    it("never refreshes an expired app login: it asks to open the app, without a request", async () => {
      const ctx = makeCtx()
      withApp(ctx, appLogin({ expiresAt: Date.now() - 1000 }))
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow(APP_EXPIRED)
      expect(ctx.host.http.request).not.toHaveBeenCalled()
    })

    it("takes the token the app renewed meanwhile when the endpoint rejects the old one", async () => {
      const ctx = makeCtx()
      withApp(ctx, appLogin(), appLogin({ accessToken: "renewed" }))
      ctx.host.http.request.mockImplementation((opts) =>
        String(opts.headers?.Authorization).includes("renewed")
          ? okUsageResponse({ five_hour: { utilization: 5, resets_at: "2099-01-01T00:00:00.000Z" } })
          : { status: 401, bodyText: "{}", headers: {} }
      )
      const plugin = await loadPlugin()
      plugin.probe(ctx)
      expect(usageAuth(ctx)).toEqual(["Bearer app-token", "Bearer renewed"])
    })

    const today = () => {
      const d = new Date()
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    }
    const withSpend = (ctx) => {
      ctx.host.ccusage.query = vi.fn(() => ({
        status: "ok",
        data: { daily: [{ date: today(), totalTokens: 1200, totalCost: 0.5 }] },
      }))
    }

    it("an expired or rejected app login leaves the local-spend card it had without it", async () => {
      const expired = makeCtx()
      withApp(expired, appLogin({ expiresAt: Date.now() - 1000 }))
      withSpend(expired)
      const result = (await loadPlugin()).probe(expired)
      expect(result.lines.map((line) => line.label)).toContain("Today")
      expect(expired.host.http.request).not.toHaveBeenCalled()

      const rejected = makeCtx()
      withApp(rejected, appLogin(), appLogin())
      withSpend(rejected)
      rejected.host.http.request.mockReturnValue({ status: 401, bodyText: "{}", headers: {} })
      expect((await loadPlugin()).probe(rejected).lines.map((line) => line.label)).toContain("Today")
    })

    it("an expired app login never shadows an inference-only CLAUDE_CODE_OAUTH_TOKEN", async () => {
      const ctx = makeCtx()
      withApp(ctx, appLogin({ expiresAt: Date.now() - 1000 }))
      withSpend(ctx)
      ctx.host.env.get.mockImplementation((name) => (name === "CLAUDE_CODE_OAUTH_TOKEN" ? "env-oauth-token" : null))
      const result = (await loadPlugin()).probe(ctx)
      expect(result.lines.map((line) => line.label)).toContain("Today")
      expect(usageAuth(ctx)).toEqual([])
    })

    it("never lays Claude Code's status line (maybe another account's) over the app's usage", async () => {
      const ctx = makeCtx()
      withApp(ctx, appLogin(), appLogin(), appLogin(), appLogin())
      ctx.host.http.request.mockReturnValue(
        okUsageResponse({ five_hour: { utilization: 12, resets_at: "2099-01-01T00:00:00.000Z" } })
      )
      ;(await loadPlugin()).probe(ctx)
      // A snapshot posted after the app's account was seen, which would otherwise go over the kept answer.
      const DIR = "/tmp/openusage-test/plugin"
      ctx.host.fs.writeText(DIR + "/account-seen.json", JSON.stringify({ account: "acc-1", since: Date.now() - 600_000 }))
      ctx.host.fs.writeText(
        DIR + "/statusline.json",
        JSON.stringify({ capturedAt: Date.now(), fiveHour: { usedPercent: 88, resetsAtMs: Date.parse("2099-01-01T00:00:00.000Z") } })
      )
      const result = (await loadPlugin()).probe(ctx)
      expect(result.lines.find((line) => line.label === "Session")?.used).toBe(12)
    })

    it("a rejected app login asks to open the app, never to run `claude`", async () => {
      const ctx = makeCtx()
      withApp(ctx, appLogin(), appLogin())
      ctx.host.http.request.mockReturnValue({ status: 401, bodyText: "{}", headers: {} })
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow(APP_EXPIRED)
      expect(refreshCalls(ctx)).toHaveLength(0)
    })

    it("reads usage with the app's login when Claude Code's expired login was not renewed", async () => {
      const ctx = makeCtx()
      ctx.host.fs.writeText(
        "~/.claude/.credentials.json",
        JSON.stringify({
          claudeAiOauth: {
            accessToken: "cli-old",
            refreshToken: "r1",
            expiresAt: Date.now() - 1000,
            scopes: ["user:profile"],
            accountUuid: "acc-1",
          },
        })
      )
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
      const readLogin = withApp(ctx, appLogin())
      ctx.host.claudeCode = { renewLogin: vi.fn(() => true) }
      ctx.host.http.request.mockReturnValue(
        okUsageResponse({ five_hour: { utilization: 12, resets_at: "2099-01-01T00:00:00.000Z" } })
      )
      const result = (await loadPlugin()).probe(ctx)
      expect(result.lines.find((line) => line.label === "Session")?.used).toBe(12)
      expect(result.staleSince).toBeUndefined()
      expect(usageAuth(ctx)).toEqual(["Bearer app-token"])
      expect(refreshCalls(ctx)).toHaveLength(0)
      expect(readLogin).toHaveBeenCalled()
      expect(ctx.host.claudeCode.renewLogin).toHaveBeenCalledTimes(1)
    })

    it("keeps Claude Code's last numbers if the app login fallback is rejected with 401", async () => {
      const ctx = makeCtx()
      const at = Date.now() - 20 * 60 * 1000
      ctx.host.fs.writeText(
        "~/.claude/.credentials.json",
        JSON.stringify({
          claudeAiOauth: {
            accessToken: "cli-old",
            refreshToken: "r1",
            expiresAt: Date.now() - 1000,
            scopes: ["user:profile"],
          },
        })
      )
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
      ctx.host.fs.writeText(
        ctx.app.pluginDataDir + "/last-usage.json",
        JSON.stringify({
          account: "acc-1",
          at,
          data: { five_hour: { utilization: 33, resets_at: "2099-01-01T00:00:00.000Z" } },
        })
      )
      withApp(ctx, appLogin(), appLogin())
      ctx.host.http.request.mockReturnValue({ status: 401, bodyText: "{}", headers: {} })
      const result = (await loadPlugin()).probe(ctx)
      expect(result.lines.find((line) => line.label === "Session")?.used).toBe(33)
      expect(result.staleSince).toBe(at)
    })

    it("reuses cached usage within the read gap when CLI account comes only from creds.oauth.accountUuid", async () => {
      const ctx = makeCtx()
      ctx.host.fs.writeText(
        "~/.claude/.credentials.json",
        JSON.stringify({
          claudeAiOauth: {
            accessToken: "cli-old",
            refreshToken: "r1",
            expiresAt: Date.now() - 1000,
            scopes: ["user:profile"],
            accountUuid: "acc-1",
          },
        })
      )
      withApp(ctx, appLogin())
      ctx.host.claudeCode = { renewLogin: vi.fn(() => false) }
      ctx.host.http.request.mockReturnValue(
        okUsageResponse({ five_hour: { utilization: 21, resets_at: "2099-01-01T00:00:00.000Z" } })
      )
      const plugin = await loadPlugin()
      const first = plugin.probe(ctx)
      expect(first.lines.find((line) => line.label === "Session")?.used).toBe(21)
      const callsAfterFirst = ctx.host.http.request.mock.calls.length

      // Second probe inside the 10-minute gap must read the cached answer keyed by acc-1 without a network call.
      const second = plugin.probe(ctx)
      expect(second.lines.find((line) => line.label === "Session")?.used).toBe(21)
      expect(second.staleSince).toEqual(expect.any(Number))
      expect(ctx.host.http.request.mock.calls.length).toBe(callsAfterFirst)
    })

    it("does not use the app's login for a different account", async () => {
      const ctx = makeCtx()
      ctx.host.fs.writeText(
        "~/.claude/.credentials.json",
        JSON.stringify({
          claudeAiOauth: {
            accessToken: "cli-old",
            refreshToken: "r1",
            expiresAt: Date.now() - 1000,
            scopes: ["user:profile"],
          },
        })
      )
      ctx.host.fs.writeText("~/.claude.json", JSON.stringify({ oauthAccount: { accountUuid: "acc-1" } }))
      withApp(ctx, appLogin({ account: "acc-2" }))
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Token expired. Run `claude` to log in again.")
      expect(ctx.host.http.request).not.toHaveBeenCalled()
    })

  it("Claude Code's own login wins, and the app is not read then", async () => {
      const ctx = makeCtx()
      const readLogin = withApp(ctx, appLogin())
      ctx.host.fs.writeText(
        "~/.claude/.credentials.json",
        JSON.stringify({ claudeAiOauth: { accessToken: "cli-token", expiresAt: Date.now() + 3600000 } })
      )
      ctx.host.http.request.mockReturnValue(
        okUsageResponse({ five_hour: { utilization: 1, resets_at: "2099-01-01T00:00:00.000Z" } })
      )
      const plugin = await loadPlugin()
      plugin.probe(ctx)
      expect(usageAuth(ctx)).toEqual(["Bearer cli-token"])
      expect(readLogin).not.toHaveBeenCalled()
    })

    it("never sends the app's login to a custom OAuth base (CLAUDE_CODE_CUSTOM_OAUTH_URL)", async () => {
      const ctx = makeCtx()
      const readLogin = withApp(ctx, appLogin())
      ctx.host.env.get.mockImplementation((name) =>
        name === "CLAUDE_CODE_CUSTOM_OAUTH_URL" ? "https://gateway.example" : null
      )
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in")
      expect(readLogin).not.toHaveBeenCalled()
      expect(ctx.host.http.request).not.toHaveBeenCalled()
    })

    it("without the app's login it stays a plain not-set-up error", async () => {
      const ctx = makeCtx()
      withApp(ctx, null)
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow("Not logged in. Run `claude` to authenticate.")
    })

    it("never names the app's account for the WSL same-account check (that would hide a WSL card)", async () => {
      const ctx = makeCtx()
      const readLogin = withApp(ctx, appLogin())
      const plugin = await loadPlugin()
      expect(plugin.accountKey(ctx)).toBeNull()
      expect(readLogin).not.toHaveBeenCalled()
    })

    it("an unreadable app login is a read failure, never a lost sign-in with a `claude` fix", async () => {
      const ctx = makeCtx()
      ctx.host.claudeDesktop = {
        readLogin: vi.fn(() => {
          throw new Error("could not read the Claude app's sign-in")
        }),
      }
      const plugin = await loadPlugin()
      expect(() => plugin.probe(ctx)).toThrow(
        "Couldn't read Claude's config.json. Check its file permissions or log into Claude again."
      )
    })
  })
})
