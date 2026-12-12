# Translate revamp: research (2026-12-12)

Owner ask: local models, any remote API, and sign-in with existing subscriptions (Claude, ChatGPT/Codex, others). Reuse OpenClaw or OMP code. Clean up the settings UI.

## What ZaDark has today

- PC settings: one "Dịch tin nhắn" row, "Cài đặt" opens a dialog (`src/pc/assets/js/zadark.js:2058-2135`, jQuery + HTML strings).
  - Engines: "Trên máy" (TranslateGemma 4B/12B, accelerator picker, OCR data, model folder) and "API đám mây" (OpenAI, Groq, xAI, Mistral, OpenRouter, custom OpenAI-compatible; one saved key, encrypted with Electron `safeStorage`, `src/pc/local-translate/cloud-provider.js`).
  - Cloud: streaming and chat context yes, footnotes no.
  - Main popup also shows debug tools (DevTools, logs export/clear) at `zadark.js:2028-2046`.
- Web extension: only a language picker; calls upstream's `api.zadark.com` (Google Translate, 20 a day). No context.
- Zalo 26.12 runs Electron 43.8.7, Node 24.22.1. ZaDark backend is plain CommonJS, copied as-is to `app.asar.unpacked`; npm deps are copied by a hand list in `gulpfile.js`.

## Subscription logins: what is allowed

| Plan | Allowed in ZaDark? | Source |
|---|---|---|
| ChatGPT (Go, Plus, Pro, Business) | Yes. Official "Sign in with ChatGPT" for open-source, locally run apps. Dynamic client registration, no sign-up with OpenAI. Needs a saved per-install `ext_agent_host_id`, Responses API, `store:false`, `stream:true`, no `temperature`. Users can cap each app's weekly use. | https://developers.openai.com/siwc/token-sharing-open-source , https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations , https://help.openai.com/en/articles/20001542 |
| Claude Pro/Max (OAuth or `claude setup-token`) | No. Only Claude Code and Anthropic's apps may use plan logins; enforced without notice. OpenCode removed it Feb 2026 after legal requests; bans reported Jan 2026. Allowed route: run the user's real `claude` program (grey area for a translator). | https://code.claude.com/docs/en/legal-and-compliance , https://www.theregister.com/software/2026/02/20/anthropic-clarifies-ban-on-third-party-tool-access-to-claude/5014546 |
| Google (Gemini CLI, Antigravity, AI Ultra) | No. Token reuse banned; Ultra-in-other-apps trial lists 7 coding apps only, until 2027-01-09. | https://antigravity.google/docs/faq/ , https://aistudio.google.com/docs/google-ai-plan-in-other-apps |
| GitHub Copilot | No known path outside the OpenCode partnership. Uncertain. | https://github.blog/changelog/2026-01-16-github-copilot-now-supports-opencode/ |

## Code to reuse

- OMP's `@oh-my-pi/pi-ai` (MIT): needs Bun and a Rust add-on. Cannot run in Zalo's Node. Reference only (`~/git/oh-my-pi/packages/ai`, `packages/catalog/src/compat/rules/auth/*.kdl`).
- OpenClaw (MIT, 2026.12.10): no longer uses pi-ai directly. Its Claude setup-token route fakes the Claude Code client (against Anthropic's terms).
- Upstream `@earendil-works/pi-ai` 1.10.0 (MIT, Node >= 22.19, ESM-only, 4.9 MB plus openai, @anthropic-ai/sdk, @google/genai, AWS Bedrock SDKs): runs on Zalo's Node 24 via `await import()`. One API for many providers, logins (`models.login`) with your own credential store, auto refresh. Whether its ChatGPT login uses the official SIWC flow: not checked.

## Cheap APIs for EN-VI

- Gemini 3.5 Flash-Lite: free tier; $0.30 in / $2.50 out per 1M tokens. Free-tier prompts may train Google models. https://ai.google.dev/gemini-api/docs/pricing
- DeepSeek `deepseek-flash`: $0.15 / $0.60 off-peak. https://api-docs.deepseek.com/quick_start/pricing
- Vietnamese quality of these: not tested.

## Cloud privacy: who trains on your chats (checked 2026-12-12)

| Provider | Trains by default? | Turn it off | Kept for |
|---|---|---|---|
| OpenAI API | No | nothing to do | abuse logs up to 30 days |
| ChatGPT plan (Sign in with ChatGPT) | Free/Go/Plus/Pro: likely yes (OpenAI docs don't say for app use) | ChatGPT Settings → Data controls → "Improve the model for everyone" off | not documented |
| Claude API | No | nothing to do (don't send feedback) | up to 30 days |
| Gemini API free tier | Yes, humans may read it | no switch; turn on billing | not stated |
| Gemini API paid | No | nothing to do | abuse logs 55 days |
| DeepSeek API | Yes | no switch; email privacy@deepseek.com | "as long as necessary" |
| OpenRouter | OpenRouter no; some providers behind it may | openrouter.ai/settings/privacy: block training providers, turn on ZDR only | not stored unless logging on |
| Groq | not stated | console.groq.com/settings/data-controls (ZDR) | up to 30 days |
| xAI API | No (unless you join a credits-for-data offer) | don't join | 30 days |
| Mistral | Free mode yes | admin.mistral.ai → Privacy → "Anonymous improvement data" off | not stated |

Sources: https://developers.openai.com/api/docs/guides/your-data , https://help.openai.com/en/articles/7730893-data-controls-faq , https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training , https://ai.google.dev/gemini-api/terms , https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html , https://openrouter.ai/docs/guides/privacy/provider-logging , https://console.groq.com/docs/your-data , https://docs.x.ai/console/faq/security , https://help.mistral.ai/en/articles/455207-can-i-opt-out-of-my-input-or-output-data-being-used-for-training

## Upstream's free translate

The web extension's translate is upstream ZaDark's own server (`api.zadark.com`, run by ZaDark's author), which calls Google Cloud Translation v2. Not Zalo's. One message at a time, no chat context. Owner rejected it as a PC choice (Q17, 2026-12-12).
