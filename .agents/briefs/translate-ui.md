# Brief: translate settings UI (lane 3)

Parent: manager agent bfa8bd37. Branch `translate-revamp` in `~/git/zadark` (HEAD 9b3903a). write=yes, no commits.

## Goal
Replace ZaDark PC's translate settings and in-chat error UI with the approved design, wired to the new backend API, so a user on macOS or Windows can pick local AI, own local AI app, sign in (ChatGPT, OpenRouter) or paste an API key, and translate.

## Done when
- The UI matches demo `~/git/agent-home/demos/zadark/translate-settings-2.html` (picks of Q37-Q41) on top of the approved v1 layout `translate-settings-1.html` (Q21-Q25).
- No code calls the removed `/v1/cloud-translate/config` routes; every call sends `x-zadark-token` (existing helpers do).
- `npx standard`, `npx vitest --run`, `yarn build` pass.
- Checked for real in a browser-like run: build, then load the built PC UI against a running built backend (or install into a test Zalo if possible) and take screenshots of every card state; list what could not be shown.

## Decisions (read in full): `.agents/decisions/translate-revamp.md`
- Q37 Đăng nhập: ChatGPT + OpenRouter buttons side by side; browser Allow page; "Đã đăng nhập (account)" + model picker + Đăng xuất; paste-address box fallback (backend `signin/paste`, 409 `port_in_use`). The UI opens the authUrl in the system browser.
- Q38 API key: one provider list + one key box + Kiểm tra (ok/error) + model picker + "Lấy key ở đâu?" + privacy card (green/orange/red from `cloud-privacy.json`, off-steps, button to settings page).
- Q39 Ollama/LM Studio: folded row "Dùng AI của bạn (Ollama, LM Studio)" inside the Trên máy card.
- Q40 Each model row always shows the quality line and speed line ("Ước tính ~N giây" before use, "Đo trên máy bạn: N giây" after).
- Q41 Cloud failure: Vietnamese error under the message + Thử lại + "Dịch bằng AI trên máy" only if a local model is downloaded. Never switch AI automatically.
- Q42 Claude default Sonnet 5.5 (backend already). ChatGPT default (Q43) still open: keep whatever the backend returns.
- Q44 (custom OpenAI-compatible endpoint) still open: do not build it; leave the provider list easy to extend.

## Prior art
- Backend API and every route/shape: `docs/translate-cloud.md`. Do not change backend files; if the API lacks something, stop and report it.
- Existing UI code: `src/pc/assets/js/zadark.js` (settings panel, current cloud card ~1399-1700, 2808-2824), `src/core/js/zadark-translate.js` (in-chat translate), scss under `src/core/scss` / `src/pc/assets/scss`. Reuse its patterns, components and Vietnamese wording; no second convention.
- Labels and numbers: `docs/translate-quality.md` (Labels section), `src/pc/local-translate/model-ratings.json`, `speed-estimates.json`.
