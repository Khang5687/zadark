# Check route: PC translate settings + in-chat cloud errors

How to see the Dịch AI settings window, the model comparison window and the in-chat cloud error box in a normal browser, against the real built backend and a fake AI server. No Zalo install, no real API keys, no money spent.

## 1. Build

```bash
cd ~/git/zadark && yarn build
```

## 2. Fake OpenAI-compatible server (port 5590)

Save as `/tmp/zd-check/fake-openai.js` and run `node /tmp/zd-check/fake-openai.js`.

Paths: `/open/v1` lists 3 models, `/auth/v1` needs `Authorization: Bearer good-key-123`, `/nolist/v1` has no `/models` (404), `/fail/v1` answers 500. Model `broken-model` answers 500, `revoked-model` answers 401.

```js
const http = require('http')
const GOOD = 'Bearer good-key-123'
const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => { raw += c })
  req.on('end', () => {
    const [, mode, ...rest] = req.url.split('/')
    const path = '/' + rest.join('/')
    if (mode === 'auth' && req.headers.authorization !== GOOD) return send(res, 401, { error: { message: 'Incorrect API key provided' } })
    if (path.startsWith('/v1/models')) {
      if (mode === 'nolist') return send(res, 404, { error: { message: 'not found' } })
      return send(res, 200, { object: 'list', data: [{ id: 'llama-3.1-8b-instruct' }, { id: 'qwen2.5-7b-instruct' }, { id: 'broken-model' }] })
    }
    if (path.startsWith('/v1/chat/completions')) {
      let body = {}
      try { body = JSON.parse(raw) } catch (e) {}
      if (body.model === 'broken-model' || mode === 'fail') return send(res, 500, { error: { message: 'Internal server error' } })
      if (body.model === 'revoked-model') return send(res, 401, { error: { message: 'Invalid API Key' } })
      const text = 'Xin chào, bạn khỏe không?'
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' })
        res.write('data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: body.model, choices: [{ index: 0, delta: { role: 'assistant', content: text }, finish_reason: null }] }) + '\n\n')
        res.write('data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: body.model, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + '\n\n')
        return res.end('data: [DONE]\n\n')
      }
      return send(res, 200, { id: 'x', object: 'chat.completion', created: 1, model: body.model, choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 } })
    }
    send(res, 404, { error: { message: 'nope ' + req.url } })
  })
}).listen(5590, '127.0.0.1', () => console.log('fake ready 5590'))
```

## 3. Backend (port 5566) pointed at the fake server

```bash
cd ~/git/zadark && ZADARK_LOCAL_TRANSLATE_DIR=/tmp/zd-check/data ZADARK_LOCAL_TRANSLATE_PORT=5566 \
  ZADARK_LMSTUDIO_URL=http://127.0.0.1:5590/open/v1 \
  ZADARK_CLOUD_TRANSLATE_BASE_URLS='{"groq":"http://127.0.0.1:5590/auth/v1","openai":"http://127.0.0.1:5590/auth/v1","openrouter":"http://127.0.0.1:5590/open/v1"}' \
  node build/pc/local-translate/backend.js
```

It prints the `x-zadark-token` to use. Signed-in OpenRouter without a real login: add `ZADARK_CLOUD_TRANSLATE_CREDENTIALS=/tmp/zd-check/creds.json` with
`{"version":1,"deviceId":"","apiKeys":{},"oauth":{"openrouter":{"access":"plain:fake","refresh":"plain:fake","expires":4102444800000}}}`.
"Model downloaded" without downloading: create an empty file at `<data dir>/models/translategemma-4b-it-gguf-q4ks/translategemma-4b-it.Q4_K_S.gguf` (the settings then show it as downloaded; translating with it will ask for the runtime).

## 4. Page that loads the built PC UI (port 5591)

```bash
mkdir -p /tmp/zd-check/site && ln -s ~/git/zadark/build/pc/assets /tmp/zd-check/site/assets
cd /tmp/zd-check/site && python3 -m http.server 5591
```

`/tmp/zd-check/site/index.html` (put the printed token in `TOKEN`):

```html
<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/assets/css/zadark-fonts.min.css">
<link rel="stylesheet" href="/assets/css/zadark.min.css">
<link rel="stylesheet" href="/assets/css/zadark-popup.min.css">
<style>body{margin:0;font-family:-apple-system,sans-serif;height:100vh} #app-page{display:flex;height:100vh} .nav__tabs__bottom{width:64px;background:#0068ff;display:flex;flex-direction:column-reverse} #chat{flex:1;padding:24px} .card{max-width:420px;padding:10px 12px;border-radius:8px;background:var(--white-message, #fff);margin:12px 0;position:relative}</style>
</head><body class="zadark zadark-pc zadark-darwin">
<div id="app"></div>
<script src="/assets/libs/zadark-jquery.min.js"></script><script src="/assets/libs/zadark-popper.min.js"></script><script src="/assets/libs/zadark-tippy.min.js"></script><script src="/assets/libs/zadark-hotkeys-js.min.js"></script><script src="/assets/libs/zadark-toastify.min.js"></script><script src="/assets/libs/zadark-webfont.min.js"></script><script src="/assets/libs/zadark-introjs.min.js"></script><script src="/assets/libs/zadark-localforage.min.js"></script>
<script src="/assets/js/zadark-shared.min.js"></script>
<script>window.ZADARK_LOCAL_TRANSLATE_API_URL="http://127.0.0.1:5566/v1";window.ZADARK_LOCAL_TRANSLATE_TOKEN="TOKEN";</script>
<script src="/assets/js/zadark-translate.min.js"></script>
<script src="/assets/js/zadark-zconv.min.js"></script>
<script src="/assets/js/zadark-reaction.min.js"></script>
<script src="/assets/js/zadark.min.js"></script>
<script>
setTimeout(() => {
  document.getElementById('app').insertAdjacentHTML('beforeend', '<div id="app-page"><div class="nav__tabs__bottom"></div><div id="chat"><div class="card" id="msg1"><div><span-15>Hello, how are you doing today?</span-15></div></div></div></div>')
}, 50)
</script>
</body></html>
```

Turn off the browser cache (DevTools "Disable cache") so a rebuild shows at once.

## 5. Steps and what you should see

Open the settings window from the page console:
`document.dispatchEvent(new CustomEvent('@ZaDark:OPEN_TRANSLATE_SETTINGS', { detail: { view: 'local' } }))` (`view`: `local`, `signin` or `apikey`).

| Step | What you should see |
| --- | --- |
| Open `local` | 3 cards (Trên máy has Khuyên dùng), 4B and 12B rows with Tải xuống, "Dùng AI của bạn" fold with a green "Đang chạy: 3 model" |
| Open the own-AI fold | LM Studio server with its 3 models and a privacy line |
| `apikey`, company OpenAI, key `bad` | red "API key không đúng hoặc đã bị thu hồi…", nothing saved |
| key `good-key-123` | saved, model picker with GPT-6 Luna "Khuyên dùng" first and GPT-6.3 Astra "Tốt nhất" next |
| Company "Tự nhập địa chỉ", address `http://example.com/v1` | red "Địa chỉ http:// chỉ dùng được cho máy này hoặc mạng nội bộ…" |
| Address `http://127.0.0.1:5590/nolist/v1`, no model name | warning "Hãy nhập tên model", picker says to type the model name |
| Same, Tên model `my-model`, Kiểm tra | "✓ Máy chủ trả lời", Đang dùng, picker shows my-model without a badge |
| "Xem so sánh" under any picker | comparison window over the settings: tested models by score (high to low), then Trên máy, then a closed fold "Model chưa kiểm chứng (N)" (open by itself when the AI in use is untested); no sideways scroll, the model in use highlighted, GitHub link at the bottom |
| `signin` with the credentials file | OpenRouter "✓ Đã đăng nhập", Dùng, model picker, green privacy card; under "Đã đăng nhập" the account (`signIn[...].account`) or, when null, the provider name |
| Make a cloud model fail (custom address `/open/v1` + model `broken-model`, or `select` Groq `revoked-model`), hover the message, click the translate button | red box under the message "✕ <AI> không dịch được tin này", reason, Thử lại, "Dịch bằng AI trên máy" when a local model is downloaded, "Mở cài đặt" for key or model problems. The box stays until ×. The chosen AI never changes by itself |
| `localStorage.removeItem('@ZaDark:TRANSLATE_ENGINE')`, no local model, no cloud choice, click translate | "Chọn AI dịch" picker with 3 options |

Proof from the first full run (2026-12-13): screenshots in `~/tmp/agent-f452d863/shots/` on the MacBook.
