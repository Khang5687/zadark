# Cloud translation: backend HTTP API

Everything the settings UI needs to sign in, pick an AI and translate through it. The backend is `src/pc/local-translate/backend.js`, running in Zalo's main process at `http://127.0.0.1:5555` (override: `ZADARK_LOCAL_TRANSLATE_PORT`). Decisions behind it: `.agents/decisions/translate-revamp.md`. Facts behind the privacy cards: `docs/translate-revamp-facts.md`.

All routes live under `/v1`. Bodies are JSON (`Content-Type: application/json`). `success` is always present. CORS is the same as the local routes. Three guards run on every request, in this order:

1. **Host**: must be `127.0.0.1:<port>` or `localhost:<port>` (the port the request arrived on), else `403 { code: "bad_host" }`. This stops DNS rebinding.
2. **Origin**: only Zalo's own pages, `file://`, `null` and loopback may call (others get `403`).
3. **Token**: every route except `GET /health` and the `OPTIONS` preflight needs the header `x-zadark-token: <per-launch token>`, else `401 { "success": false, "code": "unauthorized", "message": "Thiếu hoặc sai mã truy cập của ZaDark." }`. The token is `crypto.randomBytes(32).toString('hex')`, new on every start of Zalo, compared in constant time. `src/pc/assets/js/zadark-main.js` injects it as `window.ZADARK_LOCAL_TRANSLATE_TOKEN` into Zalo's own `file://` windows only (never a web page), next to `window.ZADARK_LOCAL_TRANSLATE_API_URL`. It arrives a moment after the page loads, so the UI helpers (`translateFetch` in `zadark-translate.js`, `localTranslateFetch` in `zadark.js`) wait up to 5 s for it once, then send it on every request. A web page that cannot read it cannot call the backend, even with a "simple" `text/plain` POST.

## Ideas

- **Method**: one of four ways to reach an AI.

  | `method` | What it is | `provider` |
  | --- | --- | --- |
  | `chatgpt` | Sign in with ChatGPT (browser, no key) | `openai`, fixed |
  | `openrouter-signin` | Sign in with OpenRouter (browser, no key) | `openrouter`, fixed |
  | `apikey` | Paste an API key | `anthropic` `google` `openai` `deepseek` `openrouter` `groq` `xai` `mistral` `minimax` |
  | `localserver` | Ollama or LM Studio already running on this computer | `ollama` `lmstudio` |

- **Active choice** (`active`): `{ method, provider, model }`. One at a time, saved on disk. Translation with `engine:"cloud"` always uses it. The backend never switches to another AI by itself, not even when it fails.
- **Credentials** stay in the backend: `~/.zadark/local-translate/cloud-credentials.json` (user profile folder on Windows), file mode 0600, secrets sealed with Electron `safeStorage` when Zalo offers it (`plain:` fallback otherwise). On Windows, mode 0600 does nothing: the file is protected only by the permissions of the user profile folder, so another program running as the same user can read it (a `plain:` fallback key is readable as is). Sign-ins refresh themselves. No route ever returns a key, a token or a refresh token, and error text is scrubbed of them. A credentials file that cannot be parsed is renamed to `cloud-credentials.json.corrupt-<time>` (never deleted) and the store starts empty, so the user signs in again; error scrubbing never fails because of it.
- **Privacy key** (`privacyKey`): the key of that AI's card in `privacy.providers` (see the privacy card section). ChatGPT sign-in has its own card (`chatgpt`); the OpenAI API key card is `openai`.

## Errors

Cloud failures use one shape, for HTTP bodies and stream `error` events:

```json
{
  "success": false,
  "message": "API key không đúng hoặc đã bị thu hồi. Hãy nhập lại key.",
  "code": "invalid_key",
  "retryable": false,
  "detail": "401 ... (provider's own text, keys removed; for logs, do not show)",
  "localModelInstalled": false
}
```

- `message` is Vietnamese and safe to show as is.
- `localModelInstalled` is present on translate, footnote and test failures (not on key-save or sign-in errors). When `true`, show the button **Dịch bằng AI trên máy**. The button only retries the same text with `engine:"local"` (omit `engine`); nothing switches automatically.
- `retryable`: a retry may work without the user doing anything.

| `code` | HTTP | `retryable` | Meaning |
| --- | --- | --- | --- |
| `not_configured` | 400 | no | No active choice (or its credential is gone) |
| `invalid_key` | 400 on key save, 502 on translate | no | Key wrong or revoked. Decided from the provider's wording before any "not found" check: "API key not found", `API_KEY_INVALID`, "User not found" (OpenRouter), "Incorrect API key", "login fail" are all `invalid_key`, never `model_not_found`. A sign-in method gives `signin_expired` instead |
| `signin_expired` | 502 | no | Sign-in expired or missing, sign in again |
| `forbidden` | 502 | no | Account may not use that model |
| `chatgpt_limit` | 502 | no | ChatGPT plan has no quota left of this kind |
| `chatgpt_not_eligible` | 502 | no | ChatGPT plan cannot use this sign-in |
| `rate_limit` | 502 | yes | Sent too fast, including a per-minute free-tier limit (`429`, `RESOURCE_EXHAUSTED`, `PerMinute`) |
| `quota` | 502 | no | Out of money or credit (`insufficient_quota`, `402`, "insufficient credits"), checked before `rate_limit` so a `429 insufficient_quota` counts here |
| `model_not_found` | 502 | no | Pick another model (also OpenRouter "no endpoints found" for a model id it does not have) |
| `privacy_blocked` | 502 | no | OpenRouter has no provider that fits the no-training rule for this model ("no endpoints found matching your data policy") |
| `network` | 502 | yes | Cannot reach the provider |
| `timeout` | 502 | yes | Provider took over 60 s |
| `server` | 502 | yes | Provider 5xx |
| `empty` | 502 | yes | AI returned no text |
| `local_server_down` | 502 | yes | Ollama / LM Studio is not running |
| `port_in_use` | 409 | no | Sign-in needs port 1455 and it is busy |
| `signin_failed` | 502 | no | Sign-in did not finish |
| `library_unavailable` | 502 | no | pi-ai could not load; reinstall ZaDark |
| `credentials_unreadable` | 502 | no | Saved credentials cannot be opened (e.g. profile changed); sign in or paste the key again |
| `cancelled` | 499 | no | Sign-in cancelled |
| `bad_url` | 400 | no | Custom server address is not a clean `http(s)://host[:port][/path]` (empty, other scheme, has user:password@, `?` or `#`, over 300 chars) |
| `http_not_allowed` | 400 | no | `http://` to a host outside this computer or the home network; use `https://` |
| `custom_redirect` | 400 on save check, 502 on translate | no | Custom server answered with a redirect; ZaDark never follows it (the key would leave that address) |
| `model_required` | 400 | no | Custom server has no model list and no model name was given |
| `unknown` | 502 | no | Anything else |

Malformed requests (a UI bug, not for users) return `{ "success": false, "message": "<English reason>" }` with 400. Unknown `loginId` returns 404 the same way.

## Routes

### `GET /v1/cloud-translate/providers`

Static catalog for the whole settings screen. No network call.

```json
{
  "success": true,
  "methods": [{ "id": "chatgpt", "name": "Đăng nhập ChatGPT", "provider": "openai" }, "..."],
  "apiKeyProviders": [{
    "id": "groq", "name": "Groq", "company": "Groq",
    "keyUrl": "https://console.groq.com/keys", "keyHint": "gsk_...",
    "defaultModel": "openai/gpt-oss-120b",
    "privacyKey": "groq",
    "models": [{ "id": "openai/gpt-oss-120b", "name": "...", "default": true, "free": false, "note": "Chưa kiểm chứng tiếng Việt.", "quality": { "rating": null } }]
  }],
  "localServers": [{ "id": "ollama", "name": "Ollama", "baseUrl": "http://localhost:11434/v1", "installUrl": "https://ollama.com/download", "privacyKey": "ollama" }],
  "localModels": [{ "id": "translategemma-4b-it", "label": "Nhanh, riêng tư; ...", "quality": { "rating": null }, "speed": { "count": 0, "medianMs": null, "medianSeconds": null } }],
  "privacy": { "...": "see Privacy card data" }
}
```

`apiKeyProviders[].models` is the curated short list. `default:true` ("Khuyên dùng") and `recommended: "best"` ("Tốt nhất") sit only on models we tested (owner decision tested-defaults-only): Anthropic, OpenAI, DeepSeek, OpenRouter and xAI have a tagged default; Google, Groq, Mistral, MiniMax and `custom` have none, so `defaultModel` is their first model and no model shows a tag. Every model also has `speed` (same shape as `status.active.speed`, see "Speed estimate"). `keyUrl` is the page where the user makes a key.

### `GET /v1/cloud-translate/status`

Query: `storagePath` (optional, for `localModelInstalled`).

```json
{
  "success": true,
  "active": {
    "method": "apikey", "provider": "groq", "model": "openai/gpt-oss-120b",
    "methodName": "API key", "providerName": "Groq", "privacyKey": "groq",
    "quality": { "rating": null },
    "speed": { "count": 3, "medianMs": 640, "medianSeconds": 0.64 }
  },
  "ready": true,
  "signIn": {
    "chatgpt": { "signedIn": true, "expires": 1797000000000, "account": "someone@example.com" },
    "openrouter-signin": { "signedIn": false, "expires": null, "account": null }
  },
  "apiKeys": { "groq": true },
  "custom": { "baseUrl": "", "hasKey": false },
  "settings": { "openrouterZdr": false },
  "localModelInstalled": false
}
```

- `active` is `null` when nothing is chosen. `ready` is false when `active` is null or its credential is missing. For local servers `ready` only means "chosen"; use `/local-servers` to know if it is running.
- `active.model` may be `""` for `chatgpt` until the first request picks a default model.
- `apiKeys` lists providers that have a saved key (`true`). Keys themselves are never returned. `apiKeys.custom` is `true` once a custom server address is saved (its key is optional); `custom.hasKey` says whether a key is saved for it.
- `signIn.*.expires` is the access token expiry in ms; it refreshes itself, so `signedIn:true` is what matters.
- `signIn.*.account` is the name to show next to "Đã đăng nhập": the e-mail (else username, else name) read locally from the stored ChatGPT access token. It is `null` when signed out, when the token carries no such claim (pi-ai stores no id token, so this is possible for any ChatGPT sign-in), and always for OpenRouter (its sign-in returns an API key, not a token with a name). Tokens are never returned.
- `localModelInstalled`: a local TranslateGemma model that fits this computer is downloaded.

### `GET /v1/cloud-translate/models`

Query: `method` (required), `provider` (required for `apikey` and `localserver`), `all=1` (optional).

```json
{ "success": true, "method": "apikey", "provider": "groq", "all": false,
  "models": [{
    "id": "openai/gpt-oss-120b", "name": "GPT OSS 120B", "default": true, "free": false,
    "note": "Chưa kiểm chứng tiếng Việt.",
    "cost": { "inputPerMillion": 0.17, "outputPerMillion": 0.36 },
    "quality": { "rating": null }
  }] }
```

- Default: the curated list. `all=1` adds every other model pi-ai knows for that provider (OpenRouter has about 400): show it behind "Xem thêm model". Chat-capable models only.
- `cost` is US dollars per million tokens, `null` when unknown or free. `free:true` marks a free-tier model.
- `chatgpt`: the models this account can use, read from OpenAI (falls back to the built-in list). `localserver`: what the server reports now, embedding models removed; first is `default`. Needs the sign-in / server to exist, else `signin_expired` / `local_server_down`.

### `GET /v1/cloud-translate/local-servers`

Probes Ollama and LM Studio (1.5 s each, in parallel).

```json
{ "success": true, "servers": [
  { "id": "ollama", "name": "Ollama", "baseUrl": "http://localhost:11434/v1", "installUrl": "https://ollama.com/download", "running": true, "models": ["qwen3:8b"] },
  { "id": "lmstudio", "name": "LM Studio", "baseUrl": "http://localhost:1234/v1", "installUrl": "https://lmstudio.ai/download", "running": false, "models": [] }
] }
```

`running:true` with `models:[]` means the server is up but has no chat model; tell the user to download one in that app. Models whose name ends in `:cloud` or `-cloud` (Ollama's hosted models, which run on Ollama's servers, not on this computer) are never listed, and `select` refuses one with 400.

### `POST /v1/cloud-translate/api-key`

Body `{ "provider": "groq", "key": "gsk_...", "select": true }`. `select` defaults to `true`: the saved key becomes the active choice (the user just chose it).

The backend checks the key with one tiny request (16 tokens, the provider's default model, 20 s) before saving.

- Key accepted: `200 { "success": true, "provider": "groq", "saved": true, "check": { "ok": true, "ms": 412 }, "active": { ... } | null }`.
- Key rejected by the provider (`invalid_key`): `400`, error shape above, **nothing saved**. Ask the user to retype it.
- Key could not be checked right now (rate limit, quota, network, server): `200`, `saved: true`, `check: { "ok": false, "code": "rate_limit", "message": "..." }`. Show `check.message` as a warning; the key is kept.
- Bad input (unknown provider, key under 8 chars, spaces): `400` plain error.

The key is never echoed in any response.

### `DELETE /v1/cloud-translate/api-key?provider=groq`

Deletes the saved key. If it was the active choice, the choice is cleared. `200 { "success": true, "provider": "groq", "deleted": true }`.

### Custom server (any OpenAI-compatible address): the `custom` provider

For LM Studio on another PC, llama.cpp, vLLM, LiteLLM, a company gateway. It is in `/providers` → `apiKeyProviders` as `{ "id": "custom", "custom": true, "models": [], "defaultModel": "", "baseUrlHint": "http://localhost:8080/v1", "baseUrl": "<saved or ''>", "hasKey": false, "privacyKey": "custom" }`. It has **no default model**: never assume one, the user picks or types it. It needs an address field, an optional key field and a model field (a dropdown from `check.models` or `/models`, a free text box when that list is empty).

Save, check and select in one call:

```
POST /v1/cloud-translate/api-key
{ "provider": "custom", "baseUrl": "http://192.168.1.5:8080/v1", "key": "optional", "model": "optional", "select": true }
```

- `baseUrl` (required): `https://...` anywhere, or `http://` only for `localhost`, `127.x`, `::1`, `10.x`, `172.16-31.x`, `192.168.x`, `169.254.x`, `100.64-127.x` (Tailscale) and `fc00::/7` / `fe80::/10`. No `user:pass@`, no `?query`, no `#hash`, max 300 chars. A trailing `/` is dropped; the stored and returned address is `origin + path`. Wrong address: `400` with `code` `bad_url` or `http_not_allowed` and a Vietnamese `message`; nothing is saved or contacted.
- `key` (optional, 6 to 512 printable characters, no spaces). Omitted: keep the saved key **only if `baseUrl` is exactly the saved address**, otherwise the old key is deleted. `""`: delete the key. A key never moves to another address.
- `model` (optional free text): omitted keeps the remembered model of the same address. A changed address forgets the old model and the active choice.
- Check (like Kiểm tra): `GET <baseUrl>/models`. If it lists models: `check: { "ok": true, "via": "models", "ms": 80, "models": ["qwen3:8b", ...] }` (embedding models are left out). If the server has no usable `/models` (404, 405, other body): with a model, one 1-token chat call: `check: { "ok": true, "via": "chat", "models": [] }`; with no model: `check: { "ok": false, "code": "model_required", "message": "...", "models": [] }`.
- `401`/`403` from the server: `400`, `code: "invalid_key"`, **nothing saved**. Other failures (`network`, `timeout`, `server`, `custom_redirect`, `model_required`, `model_not_found`...): `200`, `saved: true`, `check: { "ok": false, "code", "message" }`; show the message as a warning.
- Success: `200 { "success": true, "provider": "custom", "saved": true, "baseUrl": "...", "hasKey": true, "check": {...}, "active": {...} | null }`. `active` is set only when a model is known (typed, or remembered) and `select !== false`; with a model list and no typed model it is `null`: show the list and call `POST /select`. `active.baseUrl` is set for `custom`.

Other routes work as for any API key provider:

- `GET /v1/cloud-translate/models?method=apikey&provider=custom`: asks the server live. Lists its models, with the remembered or typed one on top (`default: true`) even if the server does not list it; with no `/models`, only that one name. `invalid_key` / `custom_redirect` as errors.
- `POST /v1/cloud-translate/select { "method": "apikey", "provider": "custom", "model": "..." }`: `model` is required unless one is remembered, else `400 model_required`. No address saved: `not_configured`.
- `DELETE /v1/cloud-translate/api-key?provider=custom`: removes key, address and remembered model, clears the choice.

Safety (tested): the key is sent only to the saved address. Requests outside `baseUrl` are blocked, and redirects are never followed (a `3xx` becomes `custom_redirect`, the target gets no request). With no key the request carries a dummy `Bearer not-needed`. The key is never in any response, the `detail`, or an error text. The address is checked again on every read, so a hand-edited `http://evil.example.com` is ignored. Translations from two servers never share a cache entry. Chat is sent as plain `max_tokens` chat completions (no `store`, no usage streaming) for the widest server support.


### `POST /v1/cloud-translate/signin/start`

Body `{ "method": "chatgpt" | "openrouter-signin" }`. Starts the browser sign-in and returns the page to open. **The UI opens `authUrl` in the user's browser** (the backend does not open it).

```json
{ "success": true, "loginId": "61368eac-...", "method": "chatgpt", "status": "waiting",
  "authUrl": "https://auth.openai.com/api/accounts/authorize?...", "error": null, "canPaste": true }
```

- ChatGPT listens on `http://127.0.0.1:1455/auth/callback`. If that port is busy: `409 { code: "port_in_use" }` (Codex CLI or another sign-in window holds it).
- OpenRouter listens on a free local port.
- Starting a sign-in again cancels the earlier one of the same method. A sign-in expires after 10 minutes.
- On success the method becomes the active choice by itself (`onSignedIn`), with that method's remembered or default model. Nothing else changes.

**Device code**: pi-ai has no official ChatGPT device-code flow for third-party apps, so there is none. The fallback is paste (next route), for when the browser cannot reach `127.0.0.1` (remote desktop, strict browser).

### `GET /v1/cloud-translate/signin/status?loginId=...`

Poll every 1 to 2 s. `status`: `waiting` | `done` | `error` | `cancelled`.

```json
{ "success": true, "loginId": "...", "method": "chatgpt", "status": "done", "authUrl": "https://...", "error": null, "canPaste": false,
  "active": { "method": "chatgpt", "provider": "openai", "model": "", "...": "same as status.active" } }
```

On `error`: `error` is `{ "code": "signin_failed", "message": "<Vietnamese>", "detail": "" }`. Stop polling on anything but `waiting`.

### `POST /v1/cloud-translate/signin/paste`

Body `{ "loginId": "...", "text": "<the full address the browser ended on, or the code>" }`. Use when `canPaste` is true and the browser says the page cannot be reached. Returns the login object like `status` (then poll `status`).

### `POST /v1/cloud-translate/signin/cancel`

Body `{ "loginId": "..." }`. Returns the login object (`status: "cancelled"`).

### `POST /v1/cloud-translate/signout`

Body `{ "method": "chatgpt" | "openrouter-signin" }`. Deletes the stored sign-in and clears the active choice if it used it. ChatGPT also revokes the refresh token at OpenAI, best effort. `200 { "success": true, "method": "chatgpt", "revoked": true | false | null }` (`null`: OpenAI could not be asked; the local copy is gone either way).

### `POST /v1/cloud-translate/select`

Body `{ "method": "apikey", "provider": "groq", "model": "openai/gpt-oss-120b" }`. `provider` is required for `apikey` and `localserver`. `model` optional: keeps the last model used with that choice, else the default (for `localserver`: the first model the server lists).

`200 { "success": true, "active": { ... } }`. Errors: `invalid_key` (no key saved for that provider), `signin_expired` (not signed in), `local_server_down`. Model ids are free text up to 200 chars (an id from `/models`).

### `DELETE /v1/cloud-translate/select`

Clears the active choice. `200 { "success": true, "active": null }`. Translating with `engine:"cloud"` then fails with `not_configured`.

### `POST /v1/cloud-translate/settings`

Body `{ "openrouterZdr": true }` (boolean). Extra OpenRouter switch, default `false`. Every OpenRouter request (key or sign-in) always sends `provider.data_collection: "deny"`; with the switch on it also sends `provider.zdr: true`, which limits OpenRouter to zero-data-retention providers (fewer models, so some fail with `privacy_blocked`). `200 { "success": true, "openrouterZdr": true }`.

### `POST /v1/cloud-translate/test`

Body `{}`. One tiny request with the active choice. `200 { "success": true, "latencyMs": 540, "model": "...", "provider": "groq" }` or a cloud error (with `localModelInstalled`).

### `POST /v1/translate`, `POST /v1/translate/stream`, `POST /v1/footnotes`

Same routes as the local engine. Add `"engine": "cloud"`; the AI is the active choice (the body has no provider or model).

Body: `{ "engine": "cloud", "text": "...", "source": "en", "target": "vi", "context": ["[Lan] Hi", "..."] }`. `context` (last 10 messages, `[Name] text`) is sent by default (decision `cloud-context-privacy`; the UI shows the privacy warning). Footnotes: `{ "engine": "cloud", "text": "...", "target": "vi" }`.

- `/v1/translate` → `{ "success": true, "languageName": "Auto", "translation": "...", "model": "...", "provider": "groq", "engine": "cloud", "cached": true? }`.
- `/v1/translate/stream` → `application/x-ndjson`, one JSON per line: `{type:"state",state:"starting"}`, `{type:"meta",languageName,model,provider,cached,engine}`, `{type:"delta",text}` (many), then `{type:"done",success,languageName,translation,model,provider,engine}` or `{type:"error", ...error shape, "partial": "text so far"}`. Closing the connection cancels the request. One generation runs at a time; more than the queue limit gets an `error` event with `code:"busy"`.
- `/v1/footnotes` → `{ "success": true, "notes": [...], "supported": true, "engine": "cloud" }` (`cached:true` when repeated).
- With no active choice, before streaming starts: HTTP `400` error shape (`not_configured`). Failures after the stream started arrive as the `error` event.
- Failures: HTTP `502` (non-stream) with the error shape and `localModelInstalled`.

Identical requests are cached in memory, per active choice.

### `GET /v1/translate/speed`

Speed to show next to each model (decision `speed-label`).

```json
{
  "success": true,
  "computer": { "class": "mac-pro-max", "name": "Mac M Pro, Max hoặc Ultra" },
  "local": {
    "translategemma-4b-it": {
      "estimate": { "minSeconds": 1.2, "maxSeconds": 2, "text": "1,2 đến 2 giây", "note": "...", "label": "Nhanh, riêng tư; ..." },
      "measured": { "count": 0, "medianMs": null, "medianSeconds": null }
    },
    "translategemma-12b-it": { "...": "..." }
  },
  "measured": { "groq:openai/gpt-oss-120b": { "count": 4, "medianMs": 640, "medianSeconds": 0.64 } }
}
```

- `local.*.estimate`: before-download estimate for this computer class (`mac-m1`, `mac-m2-m3-base`, `mac-pro-max`, `nvidia-12gb`, `nvidia-8gb`, `nvidia-6gb`, `cpu-fast`, `cpu-old`, `unknown`), from facts Part 3 §5. Estimates, not measurements. `note` is optional (for example the RAM block for 12B).
- `measured`: real time per message on this computer: median of the last 20 requests (cached answers and footnotes are not counted). Keys: `<provider>:<modelId>` for cloud (`chatgpt:<modelId>` for ChatGPT sign-in), `local:<modelId>` for local; `local.*.measured` is the same for local models. Use `measured` when `count >= 1`, else the estimate. Stored in `speed-stats.json`.
- Speed also comes inside `status.active.speed`, `providers.apiKeyProviders[].models[].speed`, `models[].speed` (`/models`, not for local servers) and `providers.localModels[].speed`.

### Speed estimate

When a cloud model has no timing on this computer (`speed.count === 0`) and `model-comparison.json` has a `secondsMedian` for it, `speed` also has `estimate`: `{ "seconds": 2.2, "label": "Ước tính ~2,2 giây (đo khi thử)", "source": "test" }`. Show `estimate.label` (it is "an estimate from our test", not a measurement). Once `count >= 1` the estimate is dropped and the measured median is used. `GET /v1/translate/speed` also returns `estimates`: the same objects for every tested cloud model, by the same keys as `measured`. Matching is the comparison rule: ChatGPT sign-in uses the ChatGPT row, any other method the row with the same provider and model id. A model the test has no time for (all untested ones) has no `estimate`.

## Privacy card data

`providers.privacy` (the file `src/pc/local-translate/cloud-privacy.json`). Show the card for `active.privacyKey` before the first use of an AI and in settings.

```json
{
  "version": 1, "checkedOn": "2026-12-12",
  "levels": { "green": "...", "orange": "...", "red": "...", "grey": "..." },
  "providers": {
    "deepseek": {
      "name": "DeepSeek", "level": "red",
      "headline": "...", "lines": ["Dạy AI: ...", "Lưu bao lâu: ...", "Người đọc: ...", "Dữ liệu nằm ở: ..."],
      "offSteps": ["..."], "offStepsNote": "...",
      "settingsUrl": "https://...", "settingsLabel": "Mở ...",
      "unconfirmed": ["what the docs do not say"],
      "sources": ["https://..."]
    }
  }
}
```

- Keys: `openai` (API key), `chatgpt` (sign-in), `anthropic`, `google`, `deepseek`, `openrouter`, `groq`, `xai`, `mistral`, `minimax`, `custom`, `ollama`, `lmstudio`.
- `level`: `green` (not used to train), `orange` (depends on plan or setting), `red` (may train on your messages), `grey` (unknown: `custom`, a server run by someone else; its card tells the user to use only servers they trust). Colour the card by it.
- `google` is one card for free and paid keys: it also has `tiers: [{ id: "free", name, level: "red", lines }, { id: "paid", level: "green", ... }]`; the card's own `level` is the worst case (`red`). `deepseek` is `red`.
- `chatgpt` also has `usageUrl`. `minimax` has `verified: false` (not in the facts doc; show "chưa kiểm chứng").
- `offSteps` is the exact way to turn training off (may be empty: then `offStepsNote` says why). `settingsUrl` opens that provider's own setting.
- All text is Vietnamese. Lines in `lines` are one short sentence each.

## Quality field

`quality: { "rating": number | null, ... }` on every model comes from `src/pc/local-translate/model-ratings.json` (key `<provider>:<modelId>`, `local:<modelId>` for local; ChatGPT sign-in uses the `openai:` keys). A measured model has `rating` (mean 1-5 over 30 messages, both directions), `scale`, `route` (`chatgpt-signin` or `direct`: which login the test used), `testedOn`, `cases`, `source`; numbers come from `docs/translate-quality.md`. `rating` is `null` for every model we could not test on its own route, and for all Mistral models (owner Q33, Q34): show "chưa đo", and the model's `note` says "Chưa kiểm chứng tiếng Việt." The `note` of a measured model is the one-line Vietnamese label from that doc. The file is edited by the quality test run, the backend only reads it (re-read on every request).

A model we tested on another route counts as tested (owner decision same-model-any-route): `model-ratings.json` has an entry `{ "sameAs": "<provider>:<modelId>", "testedVia": "ChatGPT" }` and `quality` returns the numbers of the original plus `testedVia` (the route the test ran on) and `sameAs`. Covered: OpenRouter `openai/gpt-6-luna`, `openai/gpt-6.3-astra`, `anthropic/claude-sonnet-5.5`; DeepSeek `deepseek-flash` (tested on Mistral) and xAI `grok-4.7` (tested through Kiro) carry their own numbers plus `testedVia`. Show a small "đã thử qua <testedVia>" note, not "Chưa kiểm chứng". A different version (OpenRouter `deepseek/deepseek-v4-flash` is V4, not V4.1) is not mapped. Mistral stays untested until the owner decides.

## Things the UI must know

- The old `/v1/cloud-translate/config` routes are gone; use `api-key`, `select`, `signin/*`. The `custom` provider is back as the custom server above.
- The sign-in `authUrl`, `loginId`, key text and pasted address are the only secrets that ever cross this API, and only inbound (key, pasted address) or as the public sign-in URL.
- Open `authUrl` with Zalo's own "open in browser" call. The ChatGPT page ends on `127.0.0.1:1455`; a browser that blocks it shows "can't reach this page": use `signin/paste`.
- The first hardware probe (GPU lookup, up to 20 s on Windows right after boot) runs in the background; `GET /v1/translate/speed` and `GET /v1/local-translate/status` wait for it once.

## Model comparison

### `GET /v1/cloud-translate/comparison`

Token required like the other routes. Returns `src/pc/local-translate/model-comparison.json` (copied into the build by the PC build's `src/pc/**` copy; it ships inside the pkg assets). Missing, unreadable or malformed file: `200 { "models": [] }`, never an error.

```json
{
  "testedAt": "...", "method": "...", "detailsUrl": "https://...",
  "models": [
    { "provider": "openai", "model": "gpt-6-luna", "label": "...", "score": 92, "bad": 1, "secondsMedian": 1.2, "costPer1000": 0.4, "plan": "Plus", "standIn": false, "tested": true, "privacy": "red", "active": false }
  ]
}
```

- The file is passed through as is (top-level fields and row fields); each row also gets `privacy` and `active`. Rows that are not objects with a string `provider` are dropped. Every row has a display `label` (the tested name for tested rows; the pi-ai catalog name, else a cleaned id, for untested rows). A row measured on another route has `tested: true`, `standIn: true` and `testedVia` ("ChatGPT", "Anthropic", "Mistral", "Kiro"): show it as a small route note. Rebuild with `node tests/translate-quality/comparison.mjs`; `--check` fails when the saved file is out of date.
- `privacy`: `green | orange | red | grey` from `cloud-privacy.json` for the row's provider. A row goes through the ChatGPT card (`chatgpt`) when `provider` is `chatgpt` or is `openai` with a `plan`. `provider: "local"` is `green`. A provider with no card is `grey`.
- `active: true` on the row that matches the current choice: same `model`, and either `active.method === "chatgpt"` with a ChatGPT row, or any other method with the same `provider` and a non-ChatGPT row. The local model of the app is not a cloud choice, so a `local` row is never active. Model ids must match exactly.
- Test hook: `ZADARK_MODEL_COMPARISON_PATH` points the route at another file.

## How to check it again

1. `yarn build`, then `ZADARK_LOCAL_TRANSLATE_DIR=/tmp/zd-data ZADARK_LOCAL_TRANSLATE_PORT=5566 node build/pc/local-translate/backend.js`. It prints this launch's token; export it as `T`.
2. `curl -s localhost:5566/health` works without the token. For the rest add `-H "x-zadark-token: $T"`: `/v1/cloud-translate/providers`, `/status`, `/local-servers`, `/models?method=apikey&provider=groq`, `/v1/translate/speed`. Without the header you get `401 unauthorized`.
3. `curl -s -XPOST localhost:5566/v1/cloud-translate/signin/start -H 'content-type: application/json' -d '{"method":"openrouter-signin"}'` returns an `authUrl` on `https://openrouter.ai/auth` (ChatGPT: `https://auth.openai.com/...`, needs port 1455 free).
4. `npx vitest --run tests/cloud-translate.test.js tests/cloud-custom-server.test.js tests/cloud-signin-speed-notes.test.js tests/local-translate-probes.test.js` (fake OpenAI-compatible servers, incl. one that redirects; no real key needed; the new file covers key wording, sign-in account, speed estimates and the shipped comparison rows). Test hooks: `ZADARK_CLOUD_TRANSLATE_BASE_URLS` (JSON `{provider: baseUrl}`), `ZADARK_OLLAMA_URL`, `ZADARK_LMSTUDIO_URL`, `ZADARK_CLOUD_TRANSLATE_CONFIG`, `ZADARK_CLOUD_TRANSLATE_CREDENTIALS`, `ZADARK_MODEL_COMPARISON_PATH`. Custom server by hand: `curl -XPOST .../api-key -d '{"provider":"custom","baseUrl":"http://localhost:1234/v1"}'` against LM Studio.
5. A real key: use a throwaway key, `POST /api-key`, then `POST /v1/translate {"engine":"cloud",...}`.
