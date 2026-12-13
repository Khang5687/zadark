# Local AI translation: review (2026-12-12)

## Why it exists

- Upstream ZaDark's "Dịch tin nhắn" sends each message to `api.zadark.com`, which calls Google Cloud Translation v2. It is cloud-only, one message at a time, has no chat context, and has a free-use cap.
- Zalo's own "Dịch AI" is cloud ("Zalo AI"). Whole-chat auto-translate is zCloud (paid) only. Nothing published says it uses earlier messages.
- Goal of the fork: free and private (messages never leave the machine), no separate app or server for the user, the model downloads only when the user opts in, and earlier messages in the chat (with who said them) are used to translate better.

## What is different from other tools

| Tool | Runs where | Uses earlier messages |
|---|---|---|
| Upstream ZaDark | Cloud (Google v2 via api.zadark.com) | No |
| Zalo Dịch AI | Cloud (Zalo AI) | Not documented |
| Browser extensions (Google, DeepL, Immersive Translate) | Cloud | No |
| Telegram, Discord Vencord | Cloud | No |
| WhatsApp, Apple Live Translation, Samsung Galaxy AI | On device | Not documented |
| This fork | On device (TranslateGemma 4B/12B via llama.cpp) | Yes, last 10 messages with speaker labels, per chat |

The fork also adds image text translation (local OCR), optional AI footnotes for idioms or culture terms, and an optional user-configured cloud API.

No shipping product we found does on-device, conversation-aware chat translation.

## Test results (MacBook M1 Pro, TranslateGemma 4B Q4, llama.cpp Metal)

Six short chats, each translated with and without context.

| Prompt | Translated the wrong message (context instead of text) | Context improved the result |
|---|---|---|
| Old fork prompt (custom `<context>`/`<text>` tags) | 3 of 6 | rarely |
| Google's official TranslateGemma prompt, context before it (current) | 0 of 6 | 1 to 2 of 6 (omitted subject "he hasn't returned my motorbike") |

- Speed (4B): about 0.5 to 0.9 s per message once warm; first call about 2 s.
- TranslateGemma has no official context input, so context is best effort.

### 4B vs 12B (12B Q4_K_M, 6.9 GB), 7 chats with context

| Chat | 4B with context | 12B with context |
|---|---|---|
| Mom asks if I ate (en→vi) | "tôi sẽ ăn" (wrong pronoun) | "con sẽ ăn" (right) |
| "Đi Vũng Tàu. Mà tới giờ vẫn chưa trả." | "I'm planning a trip... he hasn't returned my motorbike" | "He went to Vung Tau. And he still hasn't returned it." |
| Reply to grandma (en→vi) | "Vâng, à, cháu..." | "Vâng, bà ơi, cháu... tháng Chạp ạ" |
| Boss to staff tone | "Vui lòng" (both) | "Vui lòng" (both) |

12B is better whenever context matters. It is about 2 to 3 times slower per message. Both stay polite ("vui lòng") where a boss would not be.

## Bugs found and fixed

1. Translation never started after the ZaDark 26.4/26.5 merge. `app.asar` became a packed file, and llama-server could not open its chat template inside it. Fix: keep `pc-dist/zadark/local-translate` in `app.asar.unpacked` and load the backend from there.
2. Old prompt made the 4B model translate the context instead of the message. Fix: official prompt format with context before it.
3. First translate after download failed with "No local AI runtime passed the device check". The first run of a new binary took over 10 s on macOS (scan), past the 10 s probe timeout. Fix: 30 s.
4. Switching model (4B to 12B or back) kept using the old model: the old engine was killed but still held the port while the new one started, so the new one failed and the old one answered. Fix: wait for the old engine to exit before starting the new one.
5. Windows: no runtime offered. Zalo for Windows is a 32-bit app, so the backend saw `ia32` and skipped every Windows x64 runtime. Fix: pick by OS architecture (`PROCESSOR_ARCHITEW6432`).
6. Windows: first translate after start failed with "Runtime returned HTTP 503: Loading model" (load took over 30 s in the VM). Fix: wait up to 3 min while the engine says 503.
7. Windows: fresh Windows has no Microsoft Visual C++ runtime, so `llama-server.exe` exited with 0xC0000135 (DLL not found) and the device check said "No local AI runtime passed the device check". Fix: ZaDark ships `vcruntime140.dll`, `vcruntime140_1.dll`, `msvcp140.dll` (x64, 14.44) in `local-translate/vcrt/x64/` and copies them next to each downloaded runtime before the device check. Checked in the VM with the system runtime uninstalled: 0xC0000135 before, translate works after.
8. Windows: every cloud AI path was dead (API keys, sign-ins, custom server, Ollama/LM Studio, comparison). Zalo for Windows 26.11.12 is 32-bit Electron 22.3.9 = Node 16.17.1 (Mac Zalo is Electron 43). pi-ai needs Node 22.19+: loading it failed with "Unexpected token 'with'", and `fetch` does not exist in Node 16. Fix: on Node older than 22.19 the backend loads `local-translate/pi-ai-node16.js`, one esbuild bundle (node16, CommonJS, 2.7 MB) built by gulp `buildPiAiNode16` from `local-translate/node16/entry.mjs`. Missing web APIs (fetch from undici 5, web streams, structuredClone, `AbortSignal.any`, `URL.canParse`...) come from `node16/polyfills.mjs`, injected into the bundle only; Zalo's own globals are never touched. Mac keeps the plain ESM path.
9. Custom server: an address that is an ordinary website (`https://example.com/v1`) was saved, selected, and reported as "Tài khoản này không được phép dùng model đó." (the page text said "permission"). Fix: a web page answer gives `custom_not_ai` ("Địa chỉ này trả về một trang web, không phải máy chủ AI kiểu OpenAI...") and nothing is saved. The form also skips Chromium's English "Please enter a URL." bubble (`novalidate`).
10. API key panel: a key typed for one company stayed in the key box after switching company (the re-render keeps typed values), so Kiểm tra would send, say, an OpenAI key to a custom server. Fix: switching company clears the key, address and model boxes.
11. "Xem so sánh" only showed once a key was saved, so nobody could compare before choosing a company. Fix: the link shows under the model box in every state.

## Windows test (Win 11 VM on the Omen, 4 cores, 6 GB, Zalo 26.11.12, 4B Vulkan)

- Install 538 s (2.4 GB model + runtime). Cold first translate 19 s (includes load), next one 11 s.
- EN→VI good. VI→EN with context: 4B wrote the context line instead ("I lent my motorbike to Mr. Minh yesterday...").
- 26.5.1 build, no system VC++ runtime, CPU engine (GPU query timed out, see Still open): cold first translate 60 s.

## Still open

- The backend runs inside Zalo's main process and probes with `execFileSync` (GPU query 5 s timeout, device check 30 s), which blocks Zalo while it runs. In the VM the GPU query timed out right after boot, so it picked the slow CPU engine. Fix planned in the translate revamp: async probes, 20 s GPU query.
- MLX path (`runtime: "mlx"`, used on Apple Silicon only when `mlx_lm` is installed) ignores context and footnotes.
- Footnotes are very conservative: "Thanksgiving potluck" got none.
- Image text (OCR) not tested end to end here; it needs a real cached Zalo image.

## How to check again

1. `yarn build`, then run the backend on its own: `ZADARK_LOCAL_TRANSLATE_PORT=5566 node build/pc/local-translate/backend.js`.
2. POST to `http://127.0.0.1:5566/v1/translate` with `{"variantId":"macos-arm64-llamacpp-translategemma-4b-q4","text":"...","target":"en","context":["[Lan] ..."]}`, once with `context: []` and once with context.
3. Pass: output is the translation of `text` only, never of a context line.
4. Rendered prompt: `POST http://127.0.0.1:<llama-server port>/apply-template` with `chat_template_kwargs` (port from `pgrep -lf llama-server`).
5. Cloud AI routes (sign-in, API keys, privacy cards, speed, errors): `docs/translate-cloud.md`, section "How to check it again".

### Windows VM

Test through the Zalo UI: the backend's per-launch token blocks calling its routes from outside Zalo.

1. On the Omen: `cd ~/zadark-winvm && docker compose up -d`, open `http://100.96.217.71:8006/` (noVNC). Files in: `docker exec -d -w /shared zadark-winvm python3 -m http.server 8799`, then in the VM `iwr http://20.20.20.1:8799/<file> -OutFile C:\zd\<file> -UseBasicParsing`. Logs out: write to `\\host.lan\Data\` (= `~/zadark-winvm/shared`).
2. noVNC typing: `:` arrives as `;` and `_`/`?` come out wrong. Put long commands in a `.ps1` in `shared/`, fetch it with `iwr`, run `powershell -ep bypass -f C:\zd\<file>.ps1`. Type `:` in Zalo fields with Shift held.
3. Install: close Zalo, `C:\zd\zadark.exe install`, start Zalo. `local-translate\` under `resources\app.asar.unpacked\pc-dist\zadark\` must hold `pi-ai-node16.js`.
4. Cloud AI without logging in to Zalo: copy `tests/node16/harness.js` and `tests/node16/electron-wrap.js` to the VM, set `$env:ELECTRON_RUN_AS_NODE = '1'`, run `& "$z\Zalo.exe" C:\zd\electron-wrap.js C:\zd\harness.js \\host.lan\Data\harness.txt "$z\resources\app.asar.unpacked\pc-dist\zadark\local-translate" | Out-Null` (`$z` = `$env:LOCALAPPDATA\Programs\Zalo\Zalo-26.11.12`; the wrap writes output to a file because Zalo.exe is a GUI app). The harness runs fake provider servers (wrong key, good key, translate, stream, models list per provider; custom server; Ollama; ChatGPT/OpenRouter sign-in start and cancel; comparison). Pass: `SUMMARY 57/57 pass` under `node v16.17.1 ia32 electron 22.3.9`. On the Mac: `node tests/node16/harness.js build/pc/local-translate` with Node 24 and with a Node 16.17.1 binary from nodejs.org; both 57/57. Real calls with a fake key gave `invalid_key` for OpenAI, Anthropic and Google, and `https://example.com/v1` gave `custom_not_ai`.
5. UI pass on the owner's account (he scans the QR): open only his Cloud chat "My Documents" via search, send test messages there, crop screenshots to the ZaDark dialog or the test message. Touch no Zalo setting except Đăng xuất (tick "Xóa lịch sử trò chuyện khi đăng xuất").
6. Pass: Dịch AI shows 3 cards; local 4B translates EN→VI (cold start about 140 s in this VM); Ollama row says "Chưa thấy Ollama/LM Studio"; custom `https://example.com/v1` gives the Vietnamese not-an-AI-server error; OpenAI key `sk-test-0000000000` gives the wrong-key error (keys under 8 characters are refused before any call); links open Edge.
7. Stop the VM after (`docker compose stop`): it holds 7 GB RAM.
