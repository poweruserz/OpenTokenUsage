import { beforeEach, expect, it, vi } from "vitest"
import { makeCtx } from "../test-helpers.js"

beforeEach(() => {
  vi.resetModules()
  delete globalThis.__openusage_plugin
})

const usage = {
  plan_type: "self_serve_business_prolite",
  rate_limit: { primary_window: { used_percent: 7, limit_window_seconds: 604800 } },
  credits: { has_credits: true, unlimited: false, balance: null },
}
const ok = (body, headers = {}) => ({ status: 200, headers, bodyText: JSON.stringify(body) })

async function probe({ data, header, account = "work", reply = ok({ balance: "137.590000" }) } = {}) {
  const ctx = makeCtx()
  ctx.host.fs.writeText("~/.codex/auth.json", JSON.stringify({
    tokens: { access_token: "selected-token", account_id: account },
  }))
  const request = ctx.host.http.request
  request.mockReturnValueOnce(ok({ ...usage, ...data }, { "x-codex-credits-balance": header }))
  request.mockImplementation(() => {
    if (reply instanceof Error) throw reply
    return reply
  })
  await import("./plugin.js")
  const { lines } = globalThis.__openusage_plugin.probe(ctx)
  expect(lines.find((line) => line.label === "Weekly")?.used).toBe(7)
  return { value: lines.find((line) => line.label === "Credits")?.value, request, log: ctx.host.log }
}

it.each(["team", "business", "self_serve_business_prolite", "self_serve_business_usage_based"])(
  "reads the selected %s workspace's balance when usage returns null",
  async (plan_type) => {
    const { value, request } = await probe({ data: { plan_type }, account: "team/a b" })
    expect(value).toBe("$5.48 · 137 credits")
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[1][0]).toMatchObject({
      method: "GET",
      url: "https://chatgpt.com/backend-api/accounts/team%2Fa%20b/remaining_balance",
      headers: { Authorization: "Bearer selected-token", "ChatGPT-Account-Id": "team/a b" },
    })
  }
)

it.each([null, "", "  ", false, "invalid", [], {}])("ignores invalid balance %j before header fallback", async (balance) => {
  const { value, request } = await probe({ data: { credits: { has_credits: true, balance } }, header: "17.9" })
  expect(value).toBe("$0.68 · 17 credits")
  expect(request).toHaveBeenCalledTimes(1)
})

it.each([
  [{ has_credits: true, balance: 0 }, "$0.00 · 0 credits"],
  [{ has_credits: true, balance: "0" }, "$0.00 · 0 credits"],
  [{ has_credits: false, balance: null }, undefined],
  [{ has_credits: false, balance: "3.1" }, "$0.12 · 3 credits"],
  [{ has_credits: true, balance: "3.1" }, "$0.12 · 3 credits"],
  [{ has_credits: true, unlimited: true, balance: null }, "∞"],
])("keeps explicit credit state %j ahead of a stale header", async (credits, expected) => {
  const { value, request } = await probe({ data: { credits }, header: "1000" })
  expect(value).toBe(expected)
  expect(request).toHaveBeenCalledTimes(1)
})

it.each([
  { data: { plan_type: "plus" } },
  { data: { account_id: "different" } },
  { account: null },
  { account: ".." },
  { account: "  " },
])("skips a workspace request without a matching workspace %j", async (opts) => {
  const { value, request } = await probe(opts)
  expect(value).toBe("—")
  expect(request).toHaveBeenCalledTimes(1)
})

it("omits an unreported credit row and ignores a blank header", async () => {
  const { value, request } = await probe({ data: { credits: null }, header: " " })
  expect(value).toBeUndefined()
  expect(request).toHaveBeenCalledTimes(1)
})

it("accepts an explicit zero from the workspace", async () => {
  const { value } = await probe({ reply: ok({ balance: 0 }) })
  expect(value).toBe("$0.00 · 0 credits")
})

it("uses the refreshed token for the balance without a second refresh", async () => {
  const ctx = makeCtx()
  ctx.host.fs.writeText("~/.codex/auth.json", JSON.stringify({
    tokens: { access_token: "expired", refresh_token: "refresh", account_id: "selected" },
  }))
  const request = ctx.host.http.request
  request.mockReturnValueOnce({ status: 401 })
    .mockReturnValueOnce(ok({ access_token: "fresh" }))
    .mockReturnValueOnce(ok(usage))
    .mockReturnValueOnce({ status: 403 })
  await import("./plugin.js")
  const { lines } = globalThis.__openusage_plugin.probe(ctx)
  expect(request).toHaveBeenCalledTimes(4)
  expect(request.mock.calls[3][0].headers.Authorization).toBe("Bearer fresh")
  expect(lines.find((line) => line.label === "Credits")?.value).toBe("—")
  expect(lines.find((line) => line.label === "Weekly")?.used).toBe(7)
})

it.each([
  { status: 403 }, { status: 429 }, { status: 503 }, { status: 200, bodyText: "{" },
  ok({}), ok({ balance: null }), ok({ balance: " " }), ok({ balance: -1 }),
  new Error("request failed at /accounts/private-id/remaining_balance"),
])("keeps quotas and marks the balance unavailable on a failed read %#", async (reply) => {
  const { value, request, log } = await probe({ reply })
  expect(value).toBe("—")
  expect(request).toHaveBeenCalledTimes(2)
  expect(log.warn).toHaveBeenCalled()
  expect(JSON.stringify(log.warn.mock.calls)).not.toContain("private-id")
})
