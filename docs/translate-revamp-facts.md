# Translate revamp: checked facts (2026-12-12)

Three read-only research runs, every fact with a primary source. Summaries of what we decided are in .agents/decisions/translate-revamp.md.

# Part 1. Login methods (OMP, OpenClaw, pi-ai) and which are allowed

I checked OMP's local code, pi-ai 1.10.0 on GitHub, OpenClaw's docs and each provider's own pages, all on 2026-12-12. I ran no code.

## The short answer

Only a few logins are both allowed and useful for ordinary people. Most of the "sign in with your plan" logins in OMP and OpenClaw pretend to be another company's app. For example, they reuse the ID of the Codex CLI, Claude Code, OpenCode, Kimi CLI, ZCode or Gemini CLI. ZaDark should not copy those.

Good news on an open question in `docs/translate-revamp-research.md`: pi-ai 1.10.0 does use OpenAI's official "Sign in with ChatGPT" flow, in its file `openai-chatgpt.ts`. It uses the dynamic `dynamic_agent_client` ID, `ext_agent_host_id`, PKCE (a safety check for browser logins), and a callback to `127.0.0.1:1455`. Source: https://raw.githubusercontent.com/earendil-works/pi/v1.10.0/packages/ai/src/auth/oauth/openai-chatgpt.ts

Two things changed since your notes:
- **GitHub Models is gone.** GitHub retired it on 2026-07-30 (https://docs.github.com/en/github-models). Drop it.
- **GitHub Copilot now has an official route** for other apps: the Copilot SDK, using your own registered GitHub app. Your notes said "no known path".

## Table

Legend: ✅ yes · ❌ no · "imp." means it reuses another company's app ID.

Sources for the "in OMP / OpenClaw / pi-ai" columns:
- OMP: `~/git/oh-my-pi/packages/catalog/src/compat/rules/auth/*.kdl` and `packages/ai/src/registry/oauth/*.ts`
- pi-ai 1.10.0: `packages/ai/src/auth/oauth/load.ts` at tag v1.10.0
- OpenClaw: https://docs.openclaw.ai/providers and its sub-pages

| Method | Flow | OMP? | OpenClaw? | pi-ai? | Allowed for ZaDark? (quote + URL) | User cost | Notes |
|---|---|---|---|---|---|---|---|
| **ChatGPT, official "Sign in with ChatGPT" (SIWC)** | Browser login with PKCE, OpenAI registers a new client ID per install, callback to 127.0.0.1:1455 | ❌ (uses the Codex CLI ID `app_EMoam…`) | ✅ (OpenClaw docs show the authorize URL plus `localhost:1455` and PKCE; whether it is SIWC or the Codex CLI ID is UNCONFIRMED) | ✅ `openai-chatgpt.ts` | ✅ "your open-source app can request permission to use the user's ChatGPT plan" https://developers.openai.com/siwc/token-sharing-open-source | A ChatGPT plan (Go, Plus, Pro, Business). Plan prices UNCONFIRMED | Port 1455 is fixed. It clashes if the Codex CLI is logging in at the same time. Has a paste-the-URL backup. |
| ChatGPT using the Codex CLI ID | Browser login with PKCE on localhost:1455, client `app_EMoamEEZ73f0CkXaXp7hrann` | ✅ `openai-codex.kdl`, also a device-code version | ✅ (exact ID used: UNCONFIRMED) | ✅ `openai-codex.ts` | ❌ for us. OpenAI documents SIWC as the route for open-source apps (link above). Reusing Codex's ID is impersonation. No OpenAI page allowing it found. | Same plan | Use SIWC instead. |
| Claude Pro/Max login (OAuth or `claude setup-token`) | Browser login with PKCE on claude.ai, using Claude Code's ID | ✅ `anthropic.kdl` | ✅ setup-token, plus reuse of the Claude CLI login | ✅ `anthropic.ts` | ❌ "Anthropic does not permit third-party developers to offer Claude.ai login into their own applications… may not collect, store, or intermediate Claude.ai credentials" https://code.claude.com/docs/en/legal-and-compliance | Pro/Max | OpenClaw says "Anthropic staff told us… allowed again". That is UNCONFIRMED: Anthropic's own page above says no. |
| GitHub Copilot (OMP/pi-ai way) | Device code using OpenCode's ID `Ov23li8tweQw6odWQebz` (OMP) or VS Code Copilot's ID `Iv1.b507a08c87ecfe98` (pi-ai) | ✅ imp. | ✅ device code | ✅ imp. | ❌ as built. Borrowed IDs. | Copilot plan | OMP's code says it "intentionally uses the OpenCode app identity" (`registry/oauth/github-copilot.ts:4`). |
| **GitHub Copilot through the official Copilot SDK** | Our own registered GitHub OAuth/GitHub App, then pass the user's token to `@github/copilot-sdk` | ❌ | ❌ | ❌ | ✅ "Let users authenticate with their GitHub accounts to use GitHub Copilot through your application… billed to each user's subscription" https://docs.github.com/en/copilot/how-tos/copilot-sdk/setup/github-oauth | Needs an active Copilot plan. Does Copilot Free count? UNCONFIRMED | In technical preview (may change). Runs the Copilot CLI as a separate program. Device flow for our own app: UNCONFIRMED in these docs. |
| GitHub Models via GitHub login | — | — | — | — | ❌ Retired: "As of July 30, 2026, GitHub Models has been fully retired" https://docs.github.com/en/github-models | — | Drop it. |
| Google Gemini CLI / Code Assist login | Browser login with Gemini CLI's ID and secret, port 8085 | ✅ imp. | ❌ (no new setup) | ❌ | ❌ "you can no longer use the Login with Google" (ended 2026-06-18) https://developers.google.com/gemini-code-assist/docs/deprecations/code-assist-individuals | — | Dead for personal accounts. |
| Google Antigravity login | Browser login with PKCE, Antigravity's ID, port 51121 | ✅ imp. | ❌ | ❌ | ❌ "you may not use Antigravity entitlements or credentials (such as OAuth tokens) directly inside third-party software" https://antigravity.google/docs/faq/ | — | Accounts can be suspended. |
| Google AI Ultra plan, "in other apps" | The app's own Google desktop client, browser login with PKCE plus a key tied to the machine (DPoP), loopback callback | ✅ (omp is on Google's list) | ✅ | ✅ `google-ai-ultra.ts` (no client included) | ❌ for ZaDark. "Only connect your Google AI Ultra plan to the officially listed eligible apps (Amp, fx…, Hermes Agent, omp, OpenClaw, OpenCode, and Pi)". It is a 30-day pilot ending 2027-01-09. https://aistudio.google.com/docs/google-ai-plan-in-other-apps | Ultra plan | pi-ai says Google approves each app's client separately. ZaDark is not on the list. |
| Qwen Code login | Browser login (Qwen Code's own) | Paste-token only (`qwen-portal.kdl`) | ❌ removed ("The `qwen-oauth` Portal provider… removed") | ❌ | ❌ The free tier is gone: "Qwen OAuth is no longer available as of April 15, 2026" (search snippet of https://qwenlm.github.io/qwen-code-docs/en/users/support/troubleshooting; I could not open that line myself, the auth page below confirms paid-only). The login is now for "Qwen Code and Agent with your Plus or Pro subscription" https://qwenlm.github.io/qwen-code-docs/en/users/configuration/auth | Plus/Pro plan | No permission for other apps found (UNCONFIRMED). |
| Kimi Code login (device code) | Device code using Kimi CLI's ID plus a "kimi-fingerprint" header | ✅ imp. | ❌ (API key only) | ✅ `kimi-coding.ts` imp. | ❌ for login. Kimi says other tools must use a key: "When integrating Kimi Code into third-party development tools, you need to manually configure an API Key" https://www.kimi.com/en-cn/help/kimi-code/membership-guide | Kimi membership (price UNCONFIRMED) | |
| Kimi Code API key | Paste a key | ✅ | ✅ | ✅ | ⚠️ Allowed for "third-party development tools and platforms" (same URL). A chat translator is not a dev tool, so this is a grey area. | Membership | |
| MiniMax M Plan / Token Plan | API key, or "sign in with MiniMax" | API key only | ✅ OAuth (`minimax-portal`, flow type UNCONFIRMED) plus API key | ❌ | ✅ for the key: "Any AI tool that supports the OpenAI-compatible or Anthropic-compatible protocol" https://platform.minimax.io/docs/m-plan/faq. The OAuth: "sign in with MiniMax where supported". No public OAuth docs for other apps found (UNCONFIRMED). | Paid plan (price UNCONFIRMED) | Key is OK. Its Vietnamese quality: not tested. |
| Z.ai GLM Coding Plan | OMP: browser login using ZCode's ID and the `zcode://` app link, then makes a key | ✅ imp. | ❌ (API key only) | ❌ | ❌ "limited to use within the following officially supported tools… users may not use their subscription benefits for tools or scenarios outside of this scope" https://docs.z.ai/devpack/tool/others | Plan | ZaDark is not on the list. A key or login are both out. |
| xAI SuperGrok / X Premium+ login | Device code using Grok CLI's public ID | ✅ | ❌ | ✅ `xai.ts` | ❌ No public program for other apps found (UNCONFIRMED). xAI only announces named partners: OpenCode https://x.ai/blog/grok-opencode , Kilo https://x.ai/news/grok-kilocode , Hermes https://x.ai/news/grok-hermes | Grok plan | |
| **OpenRouter login (PKCE, app gets a key)** | Browser login with PKCE. No sign-up for us. Any localhost port works. Paste-code backup with no callback. | ✅ | ✅ | ✅ `openrouter.ts` | ✅ "Use OAuth to let your users bring their own OpenRouter API key to your app… billed to their own OpenRouter credits"; "Localhost callbacks are supported on any port" https://openrouter.ai/docs/guides/overview/auth/oauth | Free `:free` models: 20 per minute and 50 per day. Once $10+ of credits are bought: 1000 per day. https://openrouter.ai/docs/api/reference/limits | Easiest real login. The `limit` setting can cap the key's spend. |
| **Hugging Face login + Inference Providers** | We register one public app (no secret), then browser login with PKCE (any loopback port) or device code, scope `inference-api` | API key only | API key only | ❌ | ✅ "create a 'Sign in with HF' flow in any website or App"; `inference-api` scope: "Make inference requests to Inference Providers on behalf of the user" https://huggingface.co/docs/hub/oauth | Free users: no credits, they must buy some. PRO: $2/month. https://huggingface.co/docs/inference-providers/pricing | Not free for ordinary users. |
| **Local Ollama** | No login. `http://localhost:11434/v1` | ✅ | ✅ | ✅ any OpenAI-compatible server (README) | ✅ own machine. Ollama's server answers OpenAI-style calls on localhost https://docs.ollama.com/api/openai-compatibility | Free | User installs Ollama. Overlaps with your built-in llama.cpp. |
| **Local LM Studio** | No login. `http://localhost:1234/v1` | ✅ | ✅ | ✅ (README) | ✅ https://lmstudio.ai/docs/developer/openai-compat | Free | Same as Ollama. |
| Others only in OMP (Cursor, Devin, GitLab Duo, Factory, Meta Muse, Kilo, Snowflake, Alibaba, Xiaomi…) | Mixed | ✅ | some | Meta in pi-ai | Not checked: they are coding tools, not for translation | — | Skip. |

## Safe to offer ordinary users (best first)

1. **Your built-in TranslateGemma, plus "use your own local AI"** (Ollama or LM Studio, OpenAI-style address). Free, nothing leaves the PC.
2. **Sign in with ChatGPT (SIWC).** Official for open-source apps. pi-ai 1.10.0 already has it.
3. **OpenRouter sign-in.** Official. pi-ai has it. Gives a free option (`:free` models, 50 a day).
4. **API keys you already planned**, plus a MiniMax key. MiniMax says any tool may use its key.
5. **Hugging Face sign-in.** Allowed, but free users must buy credits, so it is low value. We would have to register one public HF app.
6. **GitHub Copilot through the official SDK.** Allowed, but it is a preview, needs a Copilot plan, needs our own GitHub app, and runs an extra program. Only do it if many users have Copilot.

## Refuse, and why

- **Claude Pro/Max login or `setup-token`:** Anthropic's terms ban it in plain words.
- **ChatGPT through the Codex CLI ID:** pretends to be Codex. Use SIWC instead.
- **Copilot using the OpenCode or VS Code app ID:** pretends to be another app.
- **Gemini CLI and Antigravity logins:** the personal login ended, and Antigravity bans token reuse.
- **Google AI Ultra in other apps:** only 7 listed apps, and the pilot ends 2027-01-09.
- **Qwen login:** free tier ended 2026-04-15, and nothing says other apps may use it.
- **Kimi Code login:** Kimi says other tools must use a key. The key is a grey area because it is meant for dev tools.
- **Z.ai GLM Coding Plan:** only listed tools may use it, and ZaDark is not listed.
- **xAI Grok login:** named partners only. OMP and pi-ai reuse the Grok CLI's ID.
- **GitHub Models:** retired.
# Part 2. Privacy facts per provider

# Privacy card check: 9 AI providers

I checked every provider on its own current pages, all on 2026-12-12. I had no shell, so I ran no API calls. I read the docs only. Anything a primary source does not say is marked **UNCONFIRMED**.

## Per-provider table

| Provider | (a) Trains on your messages by default? | (b) Off switch: exact path + URL | (c) How long kept | (d) Can humans read? | (e) Where data lives | Sources |
|---|---|---|---|---|---|---|
| **OpenAI API** (platform key) | **No** ("not used to train or improve OpenAI models unless you explicitly opt in"). One catch: for a limited subset of self-serve API customers ("do not have modified retention enabled and are not managed by our sales team"), OpenAI may use content to train safety classifiers and conduct safety evaluations. That is not foundation-model training (https://help.openai.com/en/articles/5722486). | Nothing to switch off. Zero Data Retention needs approval from OpenAI: Settings → Organization → Data controls → Data Retention tab, `platform.openai.com/settings/organization/data-controls/data-retention` | Abuse logs up to 30 days (longer if the law requires or to prevent harm) | **Yes, may.** "Our access to API business data stored on our systems is limited to (1) authorized employees that require access for engineering support, investigating potential platform abuse, and legal compliance and (2) specialized third-party contractors… solely to review for abuse and misuse." https://openai.com/enterprise-privacy/ | Default region not stated. Picking a region (data residency) is opt-in. | developers.openai.com/api/docs/guides/your-data ; help.openai.com/en/articles/5722486 |
| **ChatGPT plan** (Sign in with ChatGPT / Codex) | **Free, Plus, Pro: Yes** ("data sharing is enabled by default"). **Go: may train, opt-out** ("OpenAI may use conversations to improve model performance and safety. You can opt out of having your data used for training at any time." https://help.openai.com/en/articles/11989085). **Business, Enterprise, Edu: No.** | ChatGPT → Settings → Data controls → turn off "Improve the model for everyone", `chatgpt.com/settings/data-controls`. Or Privacy Portal → "Do not train on my content", `privacy.openai.com`. Either one covers "ChatGPT conversations and Codex tasks". Pressing 👍/👎 still lets OpenAI train on that whole chat. **Does the switch cover a third-party app's requests? UNCONFIRMED.** The Sign in with ChatGPT docs never mention training. | Saved chats: until you delete them, then gone within 30 days. Sign in with ChatGPT requests must send `store:false`. How long OpenAI keeps those requests: **UNCONFIRMED** | Yes: "we review conversations to improve our systems" | Not stated | help.openai.com/en/articles/7730893 ; …/5722486 ; …/20001542 ; …/8983778 ; …/6783457 ; developers.openai.com/siwc/llms-full.txt |
| **Anthropic API** | **No.** Exceptions: you send 👍/👎 feedback or bug reports, or you choose to share data. | Nothing to switch off | Deleted within 30 days. Flagged chats: messages up to 2 years, safety scores up to 7 years. Feedback: 5 years. | Yes. "Anthropic Human Review" (a small team reads what the automatic safety check flags) is on by default. Turning it off needs Enterprise Data Controls (beta, under contract). | Stored in the US. Processing may be routed to the US, Europe, Asia or Australia. | privacy.claude.com/en/articles/7996868 ; …/7996866 ; …/7996890 ; platform.claude.com/docs/en/manage-claude/enterprise-frontier-safeguards/human-review-and-access-transparency |
| **Gemini API, free tier** | **Yes**, used to "provide, improve, and develop" Google products and ML. Users in the EU/EEA, Switzerland and UK get paid-tier rules even for free. Vietnam does not. | No switch. The only way out is to link billing to the project. | Abuse logs 55 days (the abuse page covers "Gemini API and AI Studio"). How long training copies are kept: not stated | **Yes.** Human reviewers may read, after Google cuts the link to your account, key and project. | Not stated | ai.google.dev/gemini-api/terms ; ai.google.dev/gemini-api/docs/usage-policies |
| **Gemini API, paid tier** | **No.** One exception: logs you choose to share as a dataset use free-tier rules. (The invite-only "Contributor Tier" covers only "Gemini 4 Argon / Gemini 4 Hydrogen", none of the models ZaDark lists, so the app card does not mention it. Owner decision.) | Nothing to switch off. **New since 2026-10-26:** new paid projects save requests by default (`store=true`). Turn off in AI Studio → Logs (`aistudio.google.com/logs`) or send `store=false`. | Abuse logs 55 days. Your own request logs: 55 days by default, can set 7/14/28/55. Grounding with Google Search: 30 days, cannot be turned off. | Only content the safety filters flag: "authorized Google employees may assess" it | "may be stored transiently or cached in any country" where Google operates | ai.google.dev/gemini-api/docs/terms ; …/usage-policies ; …/logs-policy ; …/zdr ; aistudio.google.com/docs/changelog |
| **DeepSeek API** | **May.** Terms of Use 4.3: they may use messages "to a minimal extent" after removing identity. The developer (API) terms say nothing about training. | **A switch exists.** Terms of Use 4.3: turn off **"Improve the model for everyone"**. The menu path is **UNCONFIRMED**. **Whether it covers API calls: UNCONFIRMED.** Also opt-out by email: privacy@deepseek.com. | "As long as necessary". Your messages are kept "for as long as you have an account". | Possible: some training data is made "manually or automatically". Exact role of humans: **UNCONFIRMED** | **China** (People's Republic of China) | cdn.deepseek.com/policies/en-US/deepseek-terms-of-use.html ; …/deepseek-privacy-policy.html ; …/deepseek-open-platform-terms-of-service.html ; …/model-algorithm-disclosure.html |
| **OpenRouter** | OpenRouter itself: **No.** Its own "use your data" option is off by default; turning it on gives a 1% discount. Some companies behind it **may train**. Whether new accounts block those companies by default: **UNCONFIRMED**. The FAQ says they are skipped unless "the model training toggle" is on, but the API docs default `data_collection` to `"allow"`. | `openrouter.ai/settings/privacy` (one doc instead links `openrouter.ai/workspaces/default/settings`). Training: "separate settings for paid and free models". The exact toggle wording is behind a login, **UNCONFIRMED**. ZDR (Zero Data Retention: no storage after the answer) is **5 toggles, one per model group**: Anthropic, OpenAI, Google, SpaceXSI, All other models. A separate choice reads **"ZDR only"** or **"Allow Safety Retention"**; self-serve accounts default to Allow Safety Retention. **The app can force it per request:** `provider: {data_collection: "deny", zdr: true}`. | OpenRouter keeps no messages unless you opt in to "Private Input & Output Logging". Since 2026-10-27 it scans for child-abuse material (CSAM); flagged content may be kept. Each company behind it has its own retention. | OpenRouter: only CSAM-flagged content. Companies behind it: depends on each one | Default not stated. EU/US region routing only on Business and Enterprise plans. | openrouter.ai/docs/guides/privacy/provider-logging ; …/features/zdr.md ; …/privacy/data-collection.md ; …/routing/provider-selection.md ; …/faq |
| **Groq** | **No.** Services Agreement 4.2: Groq does not "access, use, store, or retain Inputs or Outputs except as necessary…". There is no clause allowing training. | Nothing to switch off for training. ZDR is open to every user: Data Controls, `console.groq.com/settings/data-controls` | Nothing kept by default. Up to 30 days only when troubleshooting or checking abuse. | Not stated | US (Google Cloud buckets) | console.groq.com/docs/your-data ; console.groq.com/docs/legal/services-agreement |
| **xAI API** | **No**, "without your explicit permission". Exception: free credits offered in exchange for training. | Training: nothing to switch off; just don't join a credits-for-data offer. Storage: a team admin can turn on Zero Data Retention: "Open Team Settings and find the Zero Data Retention (ZDR) row, then click Enable." https://docs.x.ai/developers/faq/security | 30 days, then deleted automatically | Yes. "A limited number of authorized personnel" may look when legally required, for example when checking misuse. | Global endpoint: "not guaranteed". `us.api.x.ai` guarantees US. | docs.x.ai/developers/faq/security ; x.ai/legal/faq-enterprise ; docs.x.ai/developers/advanced-api-usage/regions (`us.api.x.ai` serves only grok-4.7 / grok-4.6) |
| **Mistral** (Studio / API) | **Free plan: Yes**, "we may use your data". **Pay-as-you-go:** the default is **UNCONFIRMED** (the doc only says "right to opt out"). | Admin panel (`admin.mistral.ai`) → **Privacy** (left menu) → turn off the **"Anonymous improvement data"** toggle. The exact sub-page URL is **UNCONFIRMED**. The Vibe chat app has a separate toggle. ZDR is pay-as-you-go only, on request. | 30 rolling days for abuse checks (unless ZDR) | Not stated | EU by default. US if you call the US endpoint. | help.mistral.ai/en/articles/347617 ; …/455207 ; …/347629 ; legal.mistral.ai/terms/privacy-policy §5 ; legal.mistral.ai/terms/commercial-terms-of-service §4.2 |

### The two Gemini questions
- **Does billing on a project change every key in it?** Yes. The terms say the API is paid only "when accessing the API through a Cloud Project associated with an active billing account". Rate limits are "per project, not per API key". A billing account with $0 prepaid makes "all API keys in all projects" fail with HTTP 402. They do not drop back to free.
- **Can the app detect the tier?** No documented API does this. Docs show the tier only in the AI Studio Projects page ("Billing Tier" column). A 402 `payment_required` error tells you it is a paid project with no credits. Any other way to detect it: **UNCONFIRMED.**
- Sources: ai.google.dev/gemini-api/docs/billing ; …/rate-limits ; …/api-errors

## Fixes for `docs/translate-revamp-research.md` (privacy table)

1. **ChatGPT row:** change "likely yes (OpenAI docs don't say for app use)" to: Free, Plus and Pro are **on by default**, and Codex follows the ChatGPT setting. Add the Privacy Portal "Do not train on my content" as a second way out. Add that 👍/👎 still trains. Keep "UNCONFIRMED" only for whether Sign in with ChatGPT requests count. Also add:
   - Free accounts **can't** use their plan in commercial apps. Plan sharing is Go, Plus, Pro and Business only. "Supported open-source tools remain available to all ChatGPT users."
2. **Claude row:** add that flagged chats are kept up to 2 years and feedback 5 years. Add that human review is on by default.
3. **Gemini free row:** change retention "not stated" to "abuse logs 55 days". Add "free-tier rules don't apply to EU/EEA, Switzerland, UK users".
4. **Gemini paid row:** the 55 days is right, but it is missing the new default. Since 2026-10-26, new paid projects save request logs (`store=true`, 55 days). Turn off in AI Studio → Logs. Also mention the 30-day Search grounding storage and the Contributor Tier.
5. **DeepSeek row:** "Yes" should be "**May**". "no switch" is **wrong**: the Terms of Use name the toggle "Improve the model for everyone" (API coverage UNCONFIRMED). Add "stored in China". Add "kept as long as the account exists".
6. **OpenRouter row:** "turn on ZDR only" is imprecise. ZDR is 5 per-group toggles, plus a separate "ZDR only" / "Allow Safety Retention" choice. Training providers have separate paid and free settings. The app can force `data_collection:"deny"` and `zdr:true` itself. Also add CSAM retention.
7. **Groq row:** change "not stated" to **No**, per Services Agreement 4.2. Retention: nothing by default, up to 30 days only in those two cases. Add "US".
8. **xAI row:** right. Add the location note and the human-review note.
9. **Mistral row:** change retention "not stated" to **30 rolling days**. Paid default is UNCONFIRMED. Add "EU by default". The help center calls the free plan both "Experiment plan" (article 455206) and "Free mode" (article 347617).
10. **OpenAI API row:** add the small safety-classifier caveat.

## Fixes for the demo texts

- **Claude:** "Anthropic không dùng tin nhắn của bạn để dạy AI." This is right for the API by default. More exact: add "…trừ khi bạn bấm 👍/👎 gửi phản hồi" and "Lưu tối đa 30 ngày."
- **OpenRouter:** the first sentence is fine. The path is not:
  - "chặn công ty dạy AI" isn't the real label. The real control is two training settings, one for paid models and one for free. Exact wording UNCONFIRMED.
  - "bật Zero data retention" is really 5 toggles, one per model group. Choosing "ZDR only" makes most Google models unusable.
  - Better: ZaDark sends `provider.data_collection:"deny"` and `provider.zdr:true` itself, so the user does nothing.
- **DeepSeek:** "dùng tin nhắn để dạy AI và không có nút tắt" is **wrong twice**. Suggested text: "DeepSeek **có thể** dùng tin nhắn để dạy AI. Có nút tắt 'Improve the model for everyone' (chưa rõ có áp dụng cho API không) hoặc email privacy@deepseek.com. Dữ liệu lưu ở Trung Quốc."
- **ChatGPT:** the Vietnamese labels match OpenAI's own Vietnamese help page: **Cài đặt › Kiểm soát dữ liệu › Cải thiện mô hình cho mọi người**. Add three things:
  - It is "bật sẵn với Free/Plus/Pro".
  - "bấm 👍/👎 vẫn bị dùng".
  - Business/Enterprise don't train by default.

  Don't claim the switch covers ZaDark for sure: docs only say ChatGPT chats and Codex tasks.

## What to decide

**Gemini Contributor Tier:** decided (owner, 2026-12-12): the line is removed from the Google card. The tier covers only Gemini 4 Argon / Hydrogen, none of ZaDark's models.
# Part 3. Translation quality and speed, EN<->VI

Note: Part 2 is the source of truth for privacy; Part 3's DeepSeek 'trains by default' is superseded by Part 2 ('may').

# TranslateGemma and cloud models: how good and how fast for EN↔VI chat

All sources checked on 2026-12-12. I did not run anything; I only read the two docs, the repo files and the web pages linked below. Numbers I worked out myself are marked **[CALC]**. Anything without a primary source is marked **UNCONFIRMED**.

## Short version

- **No public benchmark tests VI→EN for any model we offer.** No public test checks chat-style Vietnamese either (slang, kinship pronouns, missing diacritics). That has to come from our own tests.
- **Google's paper only scores EN→VI**, and only with automatic metrics. Our 12B lands between Gemma 3 12B and Gemma 3 27B. Our 4B roughly ties Gemma 3 12B. No human review for Vietnamese.
- **Cloud models are better on paper.** One independent EN→VI benchmark (Intento) puts Gemini 3.5 Flash, Claude Sonnet, GPT-5.6 and DeepSeek V3.2 close together, with Claude Haiku 4.5 lower. TranslateGemma is not in that test, so no head-to-head exists.
- **Speed:** the 4B feels fast on any Apple Silicon Mac or NVIDIA card (about 0.5–3 s per message). It is slow on an old CPU-only laptop (20–50 s). The 12B is about 3× slower; only good Macs or GPUs make it usable.

## 1. Our own tests (`docs/local-translate-review.md`)

Setup: MacBook M1 Pro (core count not written down), llama.cpp Metal. 4B is Q4_K_S, 2.38 GB. 12B is Q4_K_M, 7.3 GB (`src/pc/local-translate/model-manifest.json`).

| Item | 4B Q4 | 12B Q4 |
|---|---|---|
| Speed | 0.5–0.9 s per message once warm. First call about 2 s. | "2–3× slower" than 4B, so about 1–2.7 s [CALC]. No direct timing. |
| Wrong message translated (official prompt) | 0 of 6 | not reported |
| Context helped | 1–2 of 6 chats | "better whenever context matters" (7 chats) |
| Mom asks if I ate (EN→VI) | ✗ "tôi sẽ ăn" (wrong pronoun) | ✓ "con sẽ ăn" |
| "Đi Vũng Tàu. Mà tới giờ vẫn chưa trả." (VI→EN) | ✗ "I'm planning a trip…" (wrong subject) | ✓ "He went to Vung Tau. And he still hasn't returned it." |
| Reply to grandma (EN→VI) | partly: "Vâng, à, cháu…" | ✓ "Vâng, bà ơi, cháu… tháng Chạp ạ" |
| Boss to staff | ✗ too polite: "Vui lòng" | ✗ too polite: "Vui lòng" |

Small sample: 6–7 chats, no scoring, one Mac. Cloud models: not tested in-house.

## 2. TranslateGemma: Google's own numbers (EN→VI only)

Source: [TranslateGemma tech report, arXiv 2601.09012, Table 4](https://arxiv.org/pdf/2601.09012). Test set is WMT24++, metric is MetricX-24 (lower is better).

| en→vi_VN | 27B | 12B | 4B |
|---|---|---|---|
| TranslateGemma | 1.97 | **2.20** | **2.87** |
| Gemma 3 (base model) | 2.56 | 2.88 | 3.62 |

- 4B TranslateGemma (2.87) is about equal to base Gemma 3 12B (2.88).
- 12B TranslateGemma beats base Gemma 3 27B.
- Vietnamese is one of the easier languages in the table. The all-language average is 3.60 for 12B and 5.32 for 4B.
- **No per-language COMET or chrF.** Only averages (Table 1): COMET22 is 83.5 for 12B and 80.1 for 4B. The [model card](https://www.kaggle.com/models/google/translategemma) says 81.6 for 4B, which disagrees with the paper.
- **VI→EN: no numbers.** WMT24++ only tests English → other languages.
- **No human review for Vietnamese.** Google's human review covered 10 language pairs, none Vietnamese. One of them, Japanese→English, got *worse* than base Gemma 3 because of name mistranslations (Table 3).
- The only models compared are Gemma 3. No cloud models.
- Input limit is 2K tokens total (model card). The card also warns the model may miss "subtle nuances, sarcasm, or figurative language".

## 3. Community tests

| Source | What it found | Has Vietnamese? |
|---|---|---|
| [r/LocalLLaMA, Alconost subtitles](https://www.reddit.com/r/LocalLLaMA/comments/1sl5k6d/we_benchmarked_translategemma12b_against_5/) (2026-04) | TranslateGemma-12B ranked 1st on automatic metrics, ahead of Gemini 3.1 Flash-Lite, DeepSeek V3.2, Claude Sonnet 4.6, GPT-5.4 mini and nano. Catch: it wrote Simplified Chinese when asked for Traditional, and the metrics did not notice. | No (es, ja, ko, th, zh) |
| [Follow-up post](https://www.reddit.com/r/LocalLLaMA/comments/1taxrm6/followup_to_my_translategemma12b_benchmark_post) | Human reviewers flagged 71% of the segments the metrics rated clean. | No |
| [Alconost human review, 16 languages](https://alconost.mt/mqm-tool/case-studies/translategemma/Alconost_MQM_Evaluation_Report_TranslateGemma.pdf) | Vietnamese only appears in the supported-language list, not among the scored languages. | No |
| Vietnamese blog [congngheaz.com](https://congngheaz.com/translategemma) | How-to article, no tests. | Yes, but no results |
| Vietnamese forums and HF discussions | Nothing found. **UNCONFIRMED.** | none found |

## 4. Cloud models: published EN↔VI evidence

**Intento 2026 EN→VI benchmark** ([page](https://inten.to/state-of-translation-automation/languages/english-to-vietnamese-translation.html)):
- Text type is business content, and the test *requires* the formal register ("quý vị"). That is the opposite of chat.
- Only EN→VI, no VI→EN.
- "Errors" means weighted errors per 1,000 words from Intento's own review (they call it LQA, three judges). Only 12 shortlisted models got that review; the rest have automatic scores only.

| Model | COMET-Kiwi ↑ | MetricX ↓ | Errors per 1k words | s per 1,000 words |
|---|---|---|---|---|
| Gemini 3.5 Flash | 0.801 | 1.13 | 22.1 | 43 |
| Claude Sonnet 4.6 | 0.797 | 1.14 | 25.7 | 75 |
| Claude Sonnet 5 | 0.801 | 1.17 | 26.0 | 51 |
| Claude Opus 4.8 | 0.798 | 1.22 | 13.8 (best) | 67 |
| GPT-5.6 Luna | 0.797 | 1.17 | not reviewed | 14 |
| GPT-4.1 | 0.794 | 1.19 | not reviewed | 18 |
| DeepSeek V3.2 | 0.791 | 1.27 | not reviewed | 26 |
| xAI Grok 4.20 (non-reasoning) | 0.789 | 1.31 | not reviewed | 21 |
| Mistral Medium 3.1 | 0.788 | 1.25 | not reviewed | 47 |
| Claude Haiku 4.5 | 0.779 | 1.38 | not reviewed | 38 |
| gpt-oss-120b | 0.776 | 1.41 | not reviewed | 1.6 |
| Gemma 4 (open-weight, not TranslateGemma) | 0.794 | 1.16 | 35.3 | 134 |
| Google Cloud Translation API | 0.770 | 2.08 | not reviewed | 0.1 |

- Intento's MetricX is a different test set from Google's WMT24++, so **you cannot compare these numbers with TranslateGemma's**.
- Not tested by Intento (**UNCONFIRMED**): gpt-4.1-mini (our OpenAI and OpenRouter default), gpt-oss-20b (Groq default), grok-3-mini, mistral-small, Gemini Flash-Lite, and TranslateGemma itself.

**Other sources**

| Source | Finding |
|---|---|
| [WMT24++ paper](https://aclanthology.org/2025.findings-acl.634.pdf) | OpenAI o1, Claude 3.5 and Gemini 1.5 Pro ranked top "for every language", Vietnamese included. Per-language numbers are only in charts. **Exact en→vi values: UNCONFIRMED.** |
| [WMT25](https://www2.statmt.org/wmt25/translation-task.html) | Vietnamese only in the automatic multilingual subtask. No EN↔VI human ranking. |
| [WMT26 findings](https://aclanthology.org/2026.wmt-main.48.pdf) | Only Czech→Vietnamese (human scores): GPT-5.5 89.5, Gemini 3.1 Pro 88.5, DeepSeek V4 Pro 77.0, Gemma 4 31B 75.7, Gemma 4 4B 74.7, Google Translate 68.9. Social-media text was the hardest category. No EN↔VI. |
| [IDiAT, IJCNLP 2025](https://aclanthology.org/2025.ijcnlp-long.97.pdf) | GPT-4o-mini, zero-shot, on Vietnamese idioms. EN→VI: BLEU 32.98 / COMET 54.51. VI→EN: 29.88 / 52.90. It translates rare or near-equivalent idioms literally (e.g. "Không nên cầm đèn chạy trước ô tô"). |
| Chat style (slang, pronouns, no diacritics) | **No benchmark found for any model. UNCONFIRMED.** |

**Cloud wait time per message** ([Artificial Analysis](https://artificialanalysis.ai/models/claude-4-5-haiku), time to first token):

| Model | Time to first token | Speed |
|---|---|---|
| Claude Haiku 4.5, reasoning off | 0.89 s | 103 tok/s (figure shown is for the reasoning variant) |
| [GPT-4.1 mini](https://artificialanalysis.ai/models/gpt-4-1-mini) | 1.86 s | 58 tok/s |
| [DeepSeek V4.1 Flash, reasoning off](https://artificialanalysis.ai/providers/deepseek) | 0.92 s | not given |
| [Gemini 3.5 Flash-Lite](https://artificialanalysis.ai/models/gemini-3-5-flash-lite) | 4.81 s (thinking setting not stated) | 327 tok/s |
| [Gemini 3.5 Flash](https://artificialanalysis.ai/models/gemini-3-5-flash), "minimal" thinking | 3.85 s | not given |

- Rough time for a 30-word message: about 1.5–3 s with reasoning off; 4–5 s for Gemini at the thinking settings measured [CALC].
- "Sign in with ChatGPT" (Codex models): wait time **UNCONFIRMED**.

## 5. Local speed by hardware (llama.cpp, Q4)

**How I worked it out [CALC]:**
- Message size: a 30-word English message is about 160 characters. The Vietnamese is about 108% as long, about 50 tokens out (Intento: Gemma tokenizer uses 0.286 tokens per Vietnamese character).
- Prompt size: about 150 tokens without context, about 500 with 10 context messages.
- Time = prompt tokens ÷ prompt speed + 50 ÷ generation speed.
- Mac and NVIDIA speeds are scaled from the Llama-2-7B Q4_0 test tables by model size (7B file 3.56 GiB vs 4B 2.2 GiB and 12B 6.8 GiB).
- Mac tables use a 2023 llama.cpp build. Today's builds are about 30% faster (the M2 Ultra test went 94 → 125 tok/s). So these Mac numbers are conservative, which is why our measured 0.5–0.9 s beats the M1 Pro estimate.

| Hardware | Base speed (source) | 4B per message | 12B per message |
|---|---|---|---|
| M1 (8 GPU cores, 68 GB/s) | 7B: 14.2 tok/s generate, 118 tok/s prompt ([#4167](https://github.com/ggml-org/llama.cpp/discussions/4167)) | 3–5 s | 9–14 s (our manifest blocks 12B below 24 GB RAM) |
| M2 / M3 base (10 GPU cores) | 7B: about 21.5 / 180 | 2–3 s | 6–9 s |
| M1 Pro / M3 Pro | 7B: 36 / 266 and 31 / 342 | 1.2–2 s (**we measured 0.5–0.9 s**) | 3.5–6 s |
| RTX 3060 12 GB | 7B: 75.6 / 2138 ([#15013](https://github.com/ggml-org/llama.cpp/discussions/15013)) | about 0.5 s | 1.4–1.7 s |
| RTX 4060 Ti 8 GB | 7B: 63.9 / 3395 | about 0.6 s | may not fit in 8 GB (**UNCONFIRMED**) |
| GTX 1660 6 GB | 7B: 41.4 / 149 | 1.4–2.7 s | does not fit (7.3 GB file > 6 GB) |
| Modern CPU only, DDR5 (Ryzen 8600G) | Gemma 3 4B: 24 / 313; 12B: 8.4 / 98 ([Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1mbs4dw/8600g_760m_llamabench_with_gemma_3_4_12_27b)) | 2.5–4 s | 7.5–11 s |
| Gaming laptop CPU only (i7-14700HX) | Gemma 3 4B Q4 about 20 tok/s, 12B about 7 tok/s ([Reddit](https://www.reddit.com/r/LocalLLaMA/comments/1p90zzi/cpuonly_llm_performance_ts_with_llamacpp/)); prompt speed not given | about 2.5 s writing time plus prompt reading | about 7 s plus prompt reading |
| Old office laptop CPU only (i5-7200U, 2 cores) | similar 4B models: 12 / 4–5 tok/s ([aitoollabs](https://aitoollabs.dev/posts/best-small-llm-for-cpu)) | 20–50 s | over 1 min (extrapolated) |

## 6. One table per model

| Model (in ZaDark) | EN→VI quality, online | VI→EN quality, online | Our own test | Known weaknesses | Speed | Honest label |
|---|---|---|---|---|---|---|
| TranslateGemma 4B Q4 | MetricX 2.87 (WMT24++), about Gemma 3 12B level ([paper](https://arxiv.org/pdf/2601.09012)). No human review. | none | 4 chats, mostly ✗ (pronoun, subject; grandma half right) | Wrong kinship pronoun; loses who did what; too polite; 2K input limit | Mac 0.5–5 s; NVIDIA about 0.5–3 s; CPU 2.5–50 s | "Nhanh, riêng tư; hay sai xưng hô và ngữ cảnh" (fast, private; often gets pronouns and context wrong) |
| TranslateGemma 12B Q4 | MetricX 2.20, better than Gemma 3 27B ([paper](https://arxiv.org/pdf/2601.09012)) | none | ✓ pronouns, subject, grandma tone; ✗ boss tone | Still too polite; slow without a good GPU or Mac; needs a lot of RAM/VRAM | Pro/Max Mac 3.5–6 s; RTX 3060 about 1.5 s; CPU 7 s to over 1 min | "Dịch tốt hơn, vẫn riêng tư; cần máy mạnh" (better, still private; needs a strong computer) |
| Gemini (3.5 Flash; Flash-Lite untested) | COMET-Kiwi 0.801, 22.1 errors per 1k ([Intento](https://inten.to/state-of-translation-automation/languages/english-to-vietnamese-translation.html)) | none | not tested | Formal-text test only; free tier may train on chats | 4–5 s at the thinking settings measured | "Chất lượng cao, gửi lên Google" (high quality, sent to Google) |
| Claude (Haiku 4.5 / Sonnet) | Haiku 0.779 / MetricX 1.38; Sonnet 4.6: 0.797, 25.7 errors per 1k (Intento) | none | not tested | Haiku is the lowest of the cloud picks here | Haiku about 1.5 s with reasoning off | Haiku: "Nhanh, khá"; Sonnet: "Rất tốt, đắt hơn" (Haiku fast and decent; Sonnet very good, pricier) |
| OpenAI (gpt-4.1-mini default; ChatGPT sign-in) | GPT-4.1: 0.794 / 1.19; GPT-5.6 Luna: 0.797 / 1.17 (Intento). 4.1-mini **UNCONFIRMED**. | GPT-4o-mini idiom set only ([IDiAT](https://aclanthology.org/2025.ijcnlp-long.97.pdf)) | not tested | Translates idioms literally (4o-mini) | 4.1-mini about 2.5 s; ChatGPT sign-in **UNCONFIRMED** | "Tốt, ổn định" (good, reliable) |
| DeepSeek | V3.2: 0.791 / 1.27 (Intento) | none | not tested | API trains on data by default | about 1–1.5 s with reasoning off | "Rẻ, khá; dữ liệu có thể bị dùng để huấn luyện" (cheap, decent; data may be used for training) |
| Groq (gpt-oss-20b), xAI (grok-3-mini), Mistral (small) | **UNCONFIRMED** (only bigger siblings tested: gpt-oss-120b 0.776, Grok 4.20 0.789, Mistral Medium 0.788) | none | not tested | none known | **UNCONFIRMED** | "Chưa kiểm chứng tiếng Việt" (Vietnamese not verified) |

## What's missing, and what I'd do next

The biggest gap is a VI→EN and chat-style test. Nothing published covers it. I'd go with a small in-house test set: about 30 real-style Zalo lines both ways, with kinship pronouns, slang, no-diacritics text and a boss tone. Run it on 4B, 12B and 2–3 cloud models, and have a native speaker score them.

Two other gaps:
- Exact en→vi numbers for cloud models in the WMT24++ charts (would need to read the chart images).
- CPU prompt-reading speed for TranslateGemma itself (I used Gemma 3 and similar 4B models as stand-ins).