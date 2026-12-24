import { beforeEach, describe, expect, it, vi } from "vitest"
import { makeCtx } from "../test-helpers.js"

const loadPlugin = async () => {
  await import("./plugin.js")
  return globalThis.__openusage_plugin
}

const GEMINI = {
  name: "Gemini Models",
  buckets: [
    { id: "gemini-weekly", window: "weekly", remaining_fraction: 0.656, reset_time: "2026-12-24T01:53:11Z" },
    { id: "gemini-5h", window: "5h", remaining_fraction: 0.915, reset_time: "2026-12-20T10:12:26Z" },
  ],
}
const THIRD_PARTY = {
  name: "Claude and GPT models",
  buckets: [
    { id: "3p-weekly", window: "weekly", remaining_fraction: 1 },
    { id: "3p-5h", window: "5h", remaining_fraction: 0, reset_time: "2026-12-20T10:15:21Z" },
  ],
}
const argon = (...buckets) => ({ name: "Gemini 4 Argon", buckets })
const ARGON_BUCKET = { id: "argon-weekly", window: "weekly", remaining_fraction: 0.25 }

const answer = (groups) => ({
  status: "ok",
  stdout: JSON.stringify({ status: "SUCCESS", command: { name: "usage", data: { groups } } }),
})

function agyCtx(result) {
  const ctx = makeCtx()
  ctx.host.agyCli = { usage: vi.fn().mockReturnValue(JSON.stringify(result)) }
  return ctx
}

const labels = (result) => result.lines.map((line) => line.label)

describe("antigravity plugin", () => {
  beforeEach(() => {
    delete globalThis.__openusage_plugin
    vi.resetModules()
  })

  it("reads the 5-hour and weekly quotas from `agy usage --json`", async () => {
    const plugin = await loadPlugin()
    const result = plugin.probe(agyCtx(answer([GEMINI, THIRD_PARTY])))

    expect(result.plan).toBeNull()
    expect(result.lines.map(({ label, used, resetsAt, periodDurationMs }) => [label, used, resetsAt, periodDurationMs])).toEqual([
      ["Session", 8, "2026-12-20T10:12:26Z", 18_000_000],
      ["Weekly", 34, "2026-12-24T01:53:11Z", 604_800_000],
      ["Claude", 100, "2026-12-20T10:15:21Z", 18_000_000],
      ["Claude Weekly", 0, undefined, 604_800_000],
    ])
  })

  // Google's terms forbid using Antigravity's tokens in other apps.
  it("never reads a login, calls a server or looks for Antigravity's local server", async () => {
    const plugin = await loadPlugin()
    const ctx = agyCtx(answer([GEMINI]))
    plugin.probe(ctx)

    expect(ctx.host.keychain.readGenericPassword).not.toHaveBeenCalled()
    expect(ctx.host.sqlite.query).not.toHaveBeenCalled()
    expect(ctx.host.http.request).not.toHaveBeenCalled()
    expect(ctx.host.ls.discover).not.toHaveBeenCalled()
  })

  it("clears the access tokens older versions saved, even when agy is missing", async () => {
    const plugin = await loadPlugin()
    const ctx = agyCtx({ status: "not_found" })
    const files = ["auth.json", "agy-auth.json"].map((name) => ctx.app.pluginDataDir + "/" + name)
    for (const file of files) ctx.host.fs.writeText(file, '{"accessToken":"old"}')

    expect(() => plugin.probe(ctx)).toThrow()
    for (const file of files) expect(ctx.host.fs.readText(file)).toBe("{}")
  })

  it.each([
    ["agy isn't installed", { status: "not_found" }, "Antigravity CLI not installed. Install Antigravity CLI to get started."],
    ["agy has no usage command yet", { status: "outdated" }, "Antigravity CLI 1.5.22+ not installed. Install Antigravity CLI 1.5.22+ to get started."],
    ["agy is signed out", { status: "signed_out" }, "Not logged in. Run `agy` to authenticate."],
    ["agy's sign-in was refused", { status: "expired" }, "Session expired. Run `agy` to log in again."],
    ["agy fails for another reason", { status: "failed" }, "Antigravity quota data unavailable. Try again later."],
    ["the answer isn't JSON", { status: "ok", stdout: "oops" }, "Antigravity quota data unavailable. Try again later."],
    ["the answer has no quota", { status: "ok", stdout: '{"status":"SUCCESS"}' }, "Antigravity quota data unavailable. Try again later."],
    ["no group has a metered quota", answer([{ name: "Shared pool", buckets: [] }]), "Antigravity quota data unavailable. Try again later."],
  ])("says what to do when %s", async (_name, result, message) => {
    const plugin = await loadPlugin()
    expect(() => plugin.probe(agyCtx(result))).toThrow(message)
  })

  it("drops a quota that is off, or without a usable fraction, and skips unknown ids", async () => {
    const plugin = await loadPlugin()
    const buckets = [
      { id: "gemini-5h", window: "5h" },
      { id: "3p-5h", window: "5h", remaining_fraction: 0, disabled: true },
      { id: "gemini-image-5h", window: "5h", remaining_fraction: 0.1 },
      { id: "gemini-weekly", window: "weekly", remaining_fraction: 1.4 },
      null,
    ]
    const result = plugin.probe(agyCtx(answer([null, { name: "Gemini Models", buckets }])))
    expect(result.lines.map((line) => [line.label, line.used])).toEqual([["Weekly", 0]])
  })

  it("shows Argon Weekly from its own group, before the Claude meters", async () => {
    const plugin = await loadPlugin()
    const result = plugin.probe(agyCtx(answer([argon(ARGON_BUCKET), GEMINI, THIRD_PARTY])))
    expect(labels(result)).toEqual(["Session", "Weekly", "Argon Weekly", "Claude", "Claude Weekly"])
    expect(result.lines[2].used).toBe(75)
  })

  it.each([
    ["disabled", [{ ...ARGON_BUCKET, disabled: true }]],
    ["ambiguous", [ARGON_BUCKET, { ...ARGON_BUCKET, id: "argon-2" }]],
    ["not weekly", [{ ...ARGON_BUCKET, window: "5h" }]],
    ["under a shared id", [{ ...ARGON_BUCKET, id: "gemini-weekly" }]],
  ])("drops an Argon quota that is %s", async (_name, buckets) => {
    const plugin = await loadPlugin()
    expect(labels(plugin.probe(agyCtx(answer([argon(...buckets), GEMINI]))))).toEqual(["Session", "Weekly"])
  })
})
