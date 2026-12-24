# Antigravity

Shows the quotas of [Google Antigravity](https://antigravity.google) from its own command line tool, `agy`.

## Overview

- **Source:** `agy usage --json`, Google's
  [documented command](https://antigravity.google/docs/cli/commands/usage/) for scripts (Antigravity CLI 1.5.22,
  2 December 2026, or later). It takes no prompt and uses no quota (its answer reports 0 tokens).
- **Sign-in:** `agy`'s own. OpenTokenUsage never sees it.

### Why only the CLI

[Google's terms](https://antigravity.google/terms) forbid using Antigravity's credentials, such as OAuth tokens, in
other software, and can suspend Antigravity access for it. They allow running the unmodified CLI, also from another
program. Up to 0.10.0 this card read those tokens and asked Google's servers, or Antigravity's local server, itself.
Don't bring that back. Access tokens those versions saved in the plugin's data folder are cleared at the first refresh.

## Setup

1. Install the [Antigravity CLI](https://antigravity.google/docs/cli). The Antigravity app alone isn't enough.
2. Run `agy` once and sign in.
3. Turn Antigravity on in Settings → Providers.

`agy` is looked for on `PATH`, then in `%LOCALAPPDATA%\agy\bin`.

## Lines

| Label         | Scope    | `agy` quota id  | What it shows                                    |
| ------------- | -------- | --------------- | ------------------------------------------------ |
| Session       | overview | `gemini-5h`     | Gemini models, 5 hours                           |
| Weekly        | overview | `gemini-weekly` | Gemini models, week                              |
| Argon Weekly  | overview | its own         | Gemini 4 Argon, week, on accounts that have it   |
| Claude        | detail   | `3p-5h`         | Claude and GPT models, 5 hours                   |
| Claude Weekly | detail   | `3p-weekly`     | Claude and GPT models, week                      |

`agy` doesn't report the plan, so the card has no plan badge. A quota without a usable `remaining_fraction` gives no
line.

## Errors

| Condition                                 | Message                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `agy` not found                           | "Antigravity CLI not installed. Install Antigravity CLI to get started."                       |
| `agy` older than 1.5.22                   | "Antigravity CLI 1.5.22+ not installed. Install Antigravity CLI 1.5.22+ to get started."       |
| `agy` signed out                          | "Not logged in. Run `agy` to authenticate."                                                    |
| `agy`'s sign-in refused or expired        | "Session expired. Run `agy` to log in again."                                                  |
| `agy` failed, timed out or gave no quota  | "Antigravity quota data unavailable. Try again later."                                         |

An older `agy` is never asked for usage: it could take the word as a prompt and spend quota on it.
