(function () {
  // Google's terms (antigravity.google/terms) forbid using Antigravity's sign-in tokens in other apps and
  // allow running its unmodified CLI. So this plugin only runs `agy usage --json`: never read a token, call
  // Google's servers or talk to Antigravity's local server here.
  var NOT_INSTALLED = "Antigravity CLI not installed. Install Antigravity CLI to get started."
  // The first version with `agy usage`.
  var OUTDATED = "Antigravity CLI 1.5.22+ not installed. Install Antigravity CLI 1.5.22+ to get started."
  var SIGNED_OUT = "Not logged in. Run `agy` to authenticate."
  var EXPIRED = "Session expired. Run `agy` to log in again."
  var UNAVAILABLE = "Antigravity quota data unavailable. Try again later."

  // Access tokens that versions up to 0.10.0 saved here.
  var OLD_TOKEN_FILES = ["auth.json", "agy-auth.json"]

  var SESSION_MS = 5 * 60 * 60 * 1000
  var WEEK_MS = 7 * 24 * 60 * 60 * 1000

  // Matched by exact id only: a future bucket (e.g. gemini-image-5h) must never silently join a pool.
  var BUCKETS = [
    { id: "gemini-5h", label: "Session", periodMs: SESSION_MS },
    { id: "gemini-weekly", label: "Weekly", periodMs: WEEK_MS },
    { id: "3p-5h", label: "Claude", periodMs: SESSION_MS },
    { id: "3p-weekly", label: "Claude Weekly", periodMs: WEEK_MS },
  ]

  // Eligible accounts get a separate Gemini 4 Argon group with its own weekly window (upstream #1395).
  // Its buckets never feed the shared pools, even under a shared bucket id.
  var ARGON_GROUP = "Gemini 4 Argon"

  // The host fs API has no remove; overwriting with an empty object is the purge.
  function purgeOldTokens(ctx) {
    for (var i = 0; i < OLD_TOKEN_FILES.length; i++) {
      var path = ctx.app.pluginDataDir + "/" + OLD_TOKEN_FILES[i]
      try {
        if (ctx.host.fs.exists(path) && ctx.host.fs.readText(path) !== "{}") ctx.host.fs.writeText(path, "{}")
      } catch (e) {
        ctx.host.log.warn("failed to clear an old saved token: " + String(e))
      }
    }
  }

  function isSharedId(id) {
    return BUCKETS.some(function (spec) { return spec.id === id })
  }

  // A quota that is off for the account, or has no usable fraction, gives no line.
  function bucketLine(ctx, label, bucket, periodMs) {
    if (bucket.disabled) return null
    var remaining = bucket.remaining_fraction
    if (typeof remaining !== "number" || !Number.isFinite(remaining)) {
      ctx.host.log.warn("quota '" + label + "' has no usable remaining_fraction; dropping its line")
      return null
    }
    return ctx.line.progress({
      label: label,
      used: Math.round((1 - Math.max(0, Math.min(1, remaining))) * 100),
      limit: 100,
      format: { kind: "percent" },
      resetsAt: bucket.reset_time || undefined,
      periodDurationMs: periodMs,
    })
  }

  // Argon needs exactly one weekly bucket with its own id, else what it measures is unclear.
  function argonLine(ctx, buckets) {
    var weekly = buckets.filter(function (bucket) { return bucket.window === "weekly" })
    if (weekly.length !== 1 || typeof weekly[0].id !== "string" || !weekly[0].id || isSharedId(weekly[0].id)) {
      if (buckets.length > 0) ctx.host.log.warn("Argon has no unambiguous weekly bucket; dropping its line")
      return null
    }
    return bucketLine(ctx, "Argon Weekly", weekly[0], WEEK_MS)
  }

  // Session, Weekly, Argon Weekly, Claude, Claude Weekly.
  function quotaLines(ctx, groups) {
    var shared = {}
    var argon = []
    for (var i = 0; i < groups.length; i++) {
      var group = groups[i]
      var buckets = group && Array.isArray(group.buckets) ? group.buckets : []
      for (var j = 0; j < buckets.length; j++) {
        var bucket = buckets[j]
        if (!bucket || typeof bucket !== "object") continue
        if (group.name === ARGON_GROUP) argon.push(bucket)
        else if (!isSharedId(bucket.id)) ctx.host.log.warn("skipping unknown quota '" + String(bucket.id) + "'")
        else if (!shared[bucket.id]) shared[bucket.id] = bucket
      }
    }
    var lines = BUCKETS.map(function (spec) {
      return shared[spec.id] ? bucketLine(ctx, spec.label, shared[spec.id], spec.periodMs) : null
    })
    lines.splice(2, 0, argonLine(ctx, argon))
    return lines.filter(Boolean)
  }

  function probe(ctx) {
    purgeOldTokens(ctx)

    // { status: "ok", stdout } | { status: "not_found" } | { status: "outdated" | "signed_out" | "expired" | "failed" }
    var answer = ctx.util.tryParseJson(ctx.host.agyCli.usage()) || {}
    if (answer.status === "not_found") throw NOT_INSTALLED
    if (answer.status === "outdated") throw OUTDATED
    if (answer.status === "signed_out") throw SIGNED_OUT
    if (answer.status === "expired") throw EXPIRED

    var usage = answer.status === "ok" ? ctx.util.tryParseJson(answer.stdout) : null
    var groups = usage && usage.command && usage.command.data && usage.command.data.groups
    var lines = Array.isArray(groups) ? quotaLines(ctx, groups) : []
    if (lines.length === 0) throw UNAVAILABLE
    return { plan: null, lines: lines }
  }

  globalThis.__openusage_plugin = { id: "antigravity", probe: probe }
})()
