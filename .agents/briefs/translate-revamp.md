# Brief: translate revamp (ZaDark PC)

Goal: ZaDark PC's "Dịch AI" offers local AI plus cloud AI (sign-in or API key), with a clean settings page that is honest about quality, speed and privacy, and works on macOS and Windows.

Decisions (read in full first, they win over this brief): `.agents/decisions/translate-revamp.md`.
Facts (single source for provider, privacy, quality and speed facts; copy from it, never from memory): `docs/translate-revamp-facts.md`. Older overview: `docs/translate-revamp-research.md` (its privacy table is partly wrong; Part 2 of the facts doc wins).
Approved look: `~/git/agent-home/demos/zadark/translate-settings-1.html` (owner said yes to Q21 to Q25 on it).

## Prior art

- `@earendil-works/pi-ai` 1.10.0 (MIT, ESM-only, Node >= 22.19): one API for many providers, `models.login` with our own credential store and auto refresh. Its `src/auth/oauth/openai-chatgpt.ts` is the official Sign in with ChatGPT flow (PKCE, callback `127.0.0.1:1455`). OpenRouter OAuth PKCE also in pi-ai. Loads in Zalo's Node 24 via `await import()` from CommonJS. We reuse it instead of writing provider clients.
- OMP's `@oh-my-pi/pi-ai` (`~/git/oh-my-pi/packages/ai`): needs Bun + Rust add-on, so reference only.
- OpenRouter docs: OAuth PKCE (`https://openrouter.ai/docs/use-cases/oauth-pkce`), provider routing `provider.data_collection: "deny"` and `zdr: true`.
- Existing code: `src/pc/local-translate/cloud-provider.js` (OpenAI-compatible providers + config file), `backend.js` (`/v1/translate` with `engine: 'cloud'`), UI in `src/pc/assets/js/zadark.js` and `src/core/js/zadark-translate.js`.
- Why we build anything: no existing Zalo tool has this; pi-ai covers the provider layer, we build only the ZaDark glue, settings and privacy cards.

## Lanes

1. Backend (Sonnet 5.5 high). Files: `src/pc/local-translate/**` (not `vcrt/`), `package.json`, `gulpfile.js`, `tests/local-translate-*.test.js`, `tests/cloud-*.test.js`, new `docs/translate-cloud.md`.
2. Quality test (Sonnet 5.5 high). Files: `tests/translate-quality/**`, `docs/translate-quality.md`. Runs a frozen copy of the backend, never edits product code.
3. UI (Opus 5.5 high), after lane 1 lands. Files: `src/pc/assets/js/zadark.js`, `src/core/js/zadark-translate.js`, `src/pc/assets/scss/**`, `src/core/scss/**`.

## Limits (all lanes)

- Leave changes uncommitted; never commit or push. The manager reviews and commits.
- PC only; the web extension stays as it is.
- Never touch `/Applications/Zalo.app`, the real Zalo data, or `~/working/projects/zadark`.
- Never read `certs/`, `.env*`, key or token files.
- Scratch: `/Users/khangnguyen/tmp/agent-zd/<lane>/`.

## Result

(manager fills in after each lane)
