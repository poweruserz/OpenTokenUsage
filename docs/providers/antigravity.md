# Antigravity

> Reverse-engineered from app bundle and language server binary. May change without notice.

Antigravity is built on Codeium/Windsurf-derived infrastructure and uses the same Codeium language server binary and Connect-RPC protocol. The discovery, port probing, and RPC endpoints are virtually identical to that stack. The key differences: Antigravity uses fraction-based per-model quota (not credits), and doesn't require an API key in the request metadata.

## Overview

- **Vendor:** Google (internal codename "Jetski")
- **Protocol:** Connect RPC v1 (JSON over HTTP) on local language server
- **Service:** `exa.language_server_pb.LanguageServerService`
- **Auth:** CSRF token from app/IDE process args; Google OAuth tokens from SQLite; `agy` token from macOS Keychain
- **Quota:** fraction (0.0–1.0, where 1.0 = 100% remaining)
- **Quota window:** 5 hours
- **Timestamps:** ISO 8601
- **Requires:** Antigravity app/IDE running, signed-in app/IDE SQLite credentials, or `agy` signed in

## Discovery

The Antigravity app/IDE language server listens on a random localhost port. Three values must be discovered from the running process.

```bash
# 1. Find process and extract CSRF token
ps -ax -o pid=,command= | grep -i '[l]anguage_server.*antigravity'
# Process name: language_server, language_server_macos, or language_server_macos_arm
# Match: --app_data_dir antigravity / antigravity-ide OR path contains /antigravity/
# Extract: --csrf_token <token>
# Extract: --extension_server_port <port>  (HTTP fallback)

# 2. Find listening ports
lsof -nP -iTCP -sTCP:LISTEN -a -p <pid>

# 3. Probe each port to find the Connect-RPC endpoint
POST https://127.0.0.1:<port>/.../GetUnleashData  → first 2xx wins
```

Port and CSRF token change on every app/IDE restart. The LS may use HTTPS with a self-signed cert.

The process listens on more than its RPC port. Antigravity 2.31.1 (seen 2026-11-11) had five: three lower ones (its host bridge and sidecars) that answer `401` to every request, then the RPC over HTTPS and over HTTP. Ports are tried in ascending order, so "any answer means alive" picked the first of the `401` ports, every quota call failed there, and the card silently fell back to Cloud Code. A port is taken when the liveness call answers 2xx; when none does, the first port whose answer isn't a `401`/`403` is used (an older build's `400`).

`agy` can also expose the same local service via an `agy` process. It has listening ports but no CSRF token or Antigravity marker flags, so discovery matches the `agy` executable directly.

## Headers (all local requests)

| Header | Required | Value |
|---|---|---|
| Content-Type | yes | `application/json` |
| Connect-Protocol-Version | yes | `1` |
| x-codeium-csrf-token | yes | `<csrf_token>` (from process args) |

## Endpoints

### GetUserStatus (primary)

Returns plan info and per-model quota for all models (Gemini, Claude, GPT-OSS) in a single call.

```
POST http://127.0.0.1:{port}/exa.language_server_pb.LanguageServerService/GetUserStatus
```

#### Request

```json
{
  "metadata": {
    "ideName": "antigravity",
    "extensionName": "antigravity",
    "ideVersion": "unknown",
    "locale": "en"
  }
}
```

#### Response

```jsonc
{
  "userStatus": {
    "planStatus": {
      "planInfo": {
        "planName": "Pro",                       // "Free" | "Pro" | "Teams" | "Ultra"
        "teamsTier": "TEAMS_TIER_PRO"
      }
    },

    "cascadeModelConfigData": {
      "clientModelConfigs": [
        {
          "label": "Gemini 3 Pro (High)",
          "modelOrAlias": { "model": "MODEL_PLACEHOLDER_M7" },
          "quotaInfo": {
            "remainingFraction": 1,              // 0.0–1.0
            "resetTime": "2026-02-07T14:23:01Z"
          }
        },
        {
          "label": "Claude Sonnet 4.5",
          "quotaInfo": { "remainingFraction": 1, "resetTime": "..." }
        },
        {
          "label": "Claude Opus 4.5 (Thinking)",
          "quotaInfo": { "remainingFraction": 1, "resetTime": "..." }
        },
        {
          "label": "GPT-OSS 120B (Medium)",
          "quotaInfo": { "remainingFraction": 1, "resetTime": "..." }
        }
        // ~7 models total, dynamic
      ]
    }
  }
}
```

### GetCommandModelConfigs (fallback)

Returns model configs with per-model quota only. No plan info, no email. Use when `GetUserStatus` fails.

```
POST http://127.0.0.1:{port}/exa.language_server_pb.LanguageServerService/GetCommandModelConfigs
```

#### Request

```json
{
  "metadata": {
    "ideName": "antigravity",
    "extensionName": "antigravity",
    "ideVersion": "unknown",
    "locale": "en"
  }
}
```

#### Response

```jsonc
{
  "clientModelConfigs": [
    // same shape as GetUserStatus.cascadeModelConfigData.clientModelConfigs
  ]
}
```

## Available Models

| Display Name | Internal ID | Provider |
|---|---|---|
| Gemini 3 Flash | 1018 | Google |
| Gemini 3 Pro (High) | 1008 | Google |
| Gemini 3 Pro (Low) | 1007 | Google |
| Claude Sonnet 4.5 | 333 | Anthropic (proxied) |
| Claude Sonnet 4.5 (Thinking) | 334 | Anthropic (proxied) |
| Claude Opus 4.6 (Thinking) | MODEL_PLACEHOLDER_M26 | Anthropic (proxied) |
| GPT-OSS 120B (Medium) | 342 | OpenAI (proxied) |

Models are dynamic — the list changes as Google adds/removes them. The plugin reads labels from the response, not a hardcoded list.

Interestingly, non-Google models (Claude, GPT-OSS) are proxied through Codeium/Windsurf infrastructure — Antigravity uses the same language server binary as Windsurf. The `GetUserStatus` response also includes `monthlyPromptCredits`, `monthlyFlowCredits`, and `monthlyFlexCreditPurchaseAmount` fields inherited from the Windsurf credit system, but these appear to be completely irrelevant to Antigravity's quota model which is purely fraction-based per model.

## Local SQLite Database

The Antigravity IDE stores auth credentials in VS Code-compatible state databases.

- **Paths, tried in order:**
  - `~/Library/Application Support/Antigravity IDE/User/globalStorage/state.vscdb`
  - `~/Library/Application Support/Antigravity/User/globalStorage/state.vscdb`
- **Table:** `ItemTable` (`key` TEXT, `value` TEXT)

### antigravityUnifiedStateSync.oauthToken (sentinel envelope → protobuf)

Google OAuth tokens are stored under this key in a double-wrapped base64 envelope.

Decoding layers:

1. Base64-decode the DB `value` → `outer` bytes.
2. `outer` field 1 (wire type 2) → `wrapper` bytes.
3. Inside `wrapper`: field 1 is the sentinel string `"oauthTokenInfoSentinelKey"`; field 2 is `payload` bytes.
4. Inside `payload`: field 1 (wire type 2) is a **UTF-8 base64 string** (not raw bytes).
5. Base64-decode that string → final `OAuthTokenInfo` protobuf.

```protobuf
message OAuthTokenInfo {
  string access_token = 1;              // "ya29...." Google OAuth access token
  string token_type = 2;                // ignored
  string refresh_token = 3;             // "1//..." Google OAuth refresh token
  Timestamp expiry = 4;                 // field 4, wire type 2
}
message Timestamp {
  int64 seconds = 1;                    // Unix epoch seconds
}
```

The plugin decodes this using a minimal protobuf wire-format parser (varint, length-delimited, fixed32, fixed64). The access token is short-lived; the refresh token is used to obtain new access tokens via Google OAuth.

### Token Refresh

```
POST https://oauth2.googleapis.com/token
Content-Type: application/x-www-form-urlencoded

client_id=1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com
&client_secret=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
&refresh_token=<refresh_token>
&grant_type=refresh_token
```

Response: `{ "access_token": "ya29...", "expires_in": 3599 }`

Same client_id/secret is there in the Antigravity app bundle, used for the Google OAuth refresh token.

## Cloud Code API (fallback)

When the language server is not running, the plugin falls back to Google's Cloud Code API using a Google OAuth access token from the unified-state protobuf, a cached refreshed token, or the `agy` keychain account.

Every Cloud Code request carries the Antigravity hub client's own User-Agent, `antigravity/hub/2.42.0 (aidev_client; os_type=windows; arch=amd64)`. A bare `antigravity` or a non-hub `antigravity/2.31.1 ...` / `antigravity/2.42.0 ...` is answered too, but as another client: on 2026-12-19 with Antigravity 2.42.0 its summary returned only the `Claude and GPT models` group (`3p-weekly`, `3p-5h`) on both hosts, leaving Gemini `Weekly` missing while `Session` fell back to `fetchAvailableModels`; `antigravity/hub/2.42.0 ...` returns both `Gemini Models` and `Claude and GPT models`. (Earlier, on 2026-11-11, a bare `antigravity` also caused `fetchAvailableModels` to return an old model set with every quota full, so the card showed 0% used while Antigravity showed 19%.)

### retrieveUserQuotaSummary (first)

The pooled meters: `gemini-5h` (Session), `gemini-weekly` (Weekly), `3p-5h` (Claude) and `3p-weekly` (Claude Weekly), matched by exact `bucketId`. The body is `{"project": "<cloudaicompanionProject>"}` from `loadCodeAssist`, or `{}` when that lookup failed. The plugin asks daily first and production only when daily's answer lacks one of the four, then merges the bodies by bucket id, the first usable bucket winning: either host can omit a whole pool (upstream #1407). Daily is the host the client itself is started with (`--cloud_code_endpoint`) and has the live counters; production answered with all four pools untouched (seen 2026-11-11, upstream #1641), which is a complete answer, so asked first it hid daily's. A `401`/`403` from one host doesn't end it: the other is still asked, and when every host that answered refused a request that named a project, the summary is asked once more without one, from the hosts that refused (as it always was before; a host that didn't answer isn't asked twice). Only then does the refusal count as a rejected token. Each summary request has a 10 s timeout, so two hanging hosts and the plan lookup still fit the probe's 30 s.

Eligible accounts also get a `Gemini 4 Argon` group with one `window: "weekly"` bucket of its own id: it becomes **Argon Weekly**, between Weekly and Claude. A disabled bucket, a `disabled` flag that isn't a boolean, or anything but exactly one weekly bucket drops that line (upstream #1395). Argon models never join the Gemini pool in the per-model fallbacks below.

When the merged summary reports other pools but no Gemini bucket at all (seen 2026-10-25 on both hosts), Session comes from `fetchAvailableModels`' Gemini models instead (the LS path uses `GetUserStatus`). Image models are left out: they have a quota of their own. Gemini's weekly window then has no data.

The plan badge and the project come from `loadCodeAssist` (body `{}`), asked before the summary: `paidTier.name`, else a known `paidTier.id` (`g1-pro-tier`, `g1-ultra-tier`, `g1-ultra-lite-tier`), else `currentTier.name`. It is one request to production with a 5 s timeout: the probe has a 30 s deadline, and both are optional, so a slow lookup leaves the badge blank and the summary asked without a project instead of costing the meters.

### fetchAvailableModels

```
POST https://cloudcode-pa.googleapis.com/v1internal:fetchAvailableModels
Authorization: Bearer <access_token>
Content-Type: application/json
User-Agent: antigravity/hub/2.42.0 (aidev_client; os_type=windows; arch=amd64)
```

Base URLs tried in order for everything but the summary (the first that answers wins):
1. `https://cloudcode-pa.googleapis.com`
2. `https://daily-cloudcode-pa.googleapis.com`

### agy keychain fallback

`agy` stores its auth in the macOS Keychain under service `gemini`, account `antigravity`. OpenUsage reads that exact account only; it does not use legacy Gemini CLI files.

For `agy`, OpenUsage calls:

1. `POST /v1internal:loadCodeAssist`
2. `POST /v1internal:retrieveUserQuota`

#### Response

```jsonc
{
  "models": {
    "gemini-3-pro": {
      "displayName": "Gemini 3 Pro",
      "model": "gemini-3-pro",
      "quotaInfo": {
        "remainingFraction": 0.8,          // 0.0–1.0
        "resetTime": "2026-02-08T10:00:00Z"
      }
    }
    // ... more models
  }
}
```

Returns 401/403 if the token is invalid or expired — triggers reactive refresh.

The response includes all models provisioned for the account. The plugin filters out non-user-facing models using three layers: (1) `isInternal: true` flag from the API, (2) empty `displayName` (catches internal autocomplete models like `chat_20706`, `tab_flash_lite_preview`), and (3) a model-ID blacklist (catches Gemini 2.5 variants and placeholders).

The Cloud Code model set is a superset of the LS model set. The LS returns only cascade-configured chat models, Cloud Code includes all provisioned models. This difference is expected.

## Plugin Strategy

1. Probe the Antigravity app/IDE language server.
2. Probe the `agy` local language server.
3. Read SQLite token candidates from both Antigravity state DB paths.
4. Try unexpired SQLite/cached access tokens: the plan and project from `loadCodeAssist`, then `retrieveUserQuotaSummary` (then `fetchAvailableModels` for builds without it).
5. Refresh SQLite refresh tokens only after auth failure or when no access token exists.
6. Read `agy` keychain token from service `gemini`, account `antigravity`, then call `loadCodeAssist` and `retrieveUserQuota`.
7. Only when every login above is missing or was refused, and Credential Manager holds a unified sign-in (service `gemini`, account `antigravity-unified`): run `agy usage --json` via the native host (`ctx.host.agyCli.usage()`) and parse `command.data.groups[].buckets[]` through `parseQuotaSummary`. This covers Antigravity 2.42+ Windows builds whose hub language server omits `--csrf_token` and whose unified credential cannot be refreshed by the legacy OAuth client. It comes last because it reports no plan, may be signed in to another account than the IDE, and is slow: 4 to 6 s, 20.8 s for a first cold run on a busy PC. It gets up to 25 s, and always leaves 2 s of the probe's 30 s for the plugin's own error.
8. If all strategies fail:
   - No login found, or only a unified one with `agy` not installed: "Start Antigravity or run `agy` and try again." Only this one counts as "nothing set up" for a new install's detection.
   - Every login found was refused: "Session expired. Run `agy` to log in again." For SQLite and the `agy` keychain token that is Cloud Code or Google's token refresh refusing (400/401/403, and no refresh worked), or an expired one with nothing to refresh it. For the unified login it is `agy` saying it is signed out: exit code 1 with the error on stderr, "Please sign in to view account usage." (`agy usage`, 1.6.1) or the "authentication required" of [headless mode](https://antigravity.google/docs/cli/headless). A refused login stays "Session expired" when `agy` isn't installed.
   - Otherwise (5xx, timeouts, no models, a refresh that failed or worked but Cloud Code then didn't answer, `agy` installed but failing for another reason): "Antigravity quota data unavailable. Try again later."
