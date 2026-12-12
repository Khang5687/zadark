// Runs the cloud AI paths of a local-translate folder against fake providers.
// usage: node harness.js <local-translate dir>
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const ltDir = path.resolve(process.argv[2])
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zd-harness-'))
const dataDir = path.join(tempDir, 'data')
fs.mkdirSync(dataDir, { recursive: true })
process.env.ZADARK_LOCAL_TRANSLATE_DIR = dataDir
process.env.ZADARK_LOCAL_TRANSLATE_RUNTIME_DIR = path.join(tempDir, 'runtime')
process.env.ZADARK_ZALO_DATA_DIR = path.join(tempDir, 'zalo')
process.env.ZADARK_CLOUD_TRANSLATE_CONFIG = path.join(dataDir, 'cloud-provider.json')

const results = []
const record = (name, ok, info) => {
  results.push({ name, ok, info })
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' :: ' + info : ''}`)
}

const requests = []
const sse = (res, events) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  for (const event of events) res.write(event)
  res.end()
}
const data = (obj, name) => (name ? `event: ${name}\n` : '') + `data: ${JSON.stringify(obj)}\n\n`

function keyOf (req, url) {
  return String(req.headers.authorization || '').replace(/^Bearer /, '') || req.headers['x-api-key'] || req.headers['x-goog-api-key'] || url.searchParams.get('key') || ''
}

const fake = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => { raw += c })
  req.on('end', () => {
    const url = new URL(req.url, 'http://x')
    const key = keyOf(req, url)
    let body = null
    try { body = JSON.parse(raw) } catch (e) {}
    requests.push({ method: req.method, path: url.pathname, key })
    const p = url.pathname
    if (req.method === 'GET' && p.endsWith('/models')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ object: 'list', data: [{ id: 'qwen3:8b', object: 'model' }, { id: 'gemma3:4b', object: 'model' }] }))
    }
    if (key.includes('bad')) {
      if (p.includes('/messages')) {
        res.writeHead(401, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }))
      }
      if (p.includes(':streamGenerateContent') || p.includes(':generateContent')) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } }))
      }
      res.writeHead(401, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ error: { message: 'Incorrect API key provided: ' + key, type: 'invalid_request_error', code: 'invalid_api_key' } }))
    }
    const model = (body && body.model) || 'm'
    if (p.endsWith('/chat/completions')) {
      const chunk = (delta, finish) => data({ id: 'x', object: 'chat.completion.chunk', created: 1, model, choices: [{ index: 0, delta, finish_reason: finish || null }] })
      return sse(res, [chunk({ role: 'assistant', content: '' }), chunk({ content: 'Xin ' }), chunk({ content: 'chào' }, 'stop'),
        data({ id: 'x', object: 'chat.completion.chunk', created: 1, model, choices: [], usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 } }), 'data: [DONE]\n\n'])
    }
    if (p.endsWith('/messages')) {
      return sse(res, [
        data({ type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 3, output_tokens: 1 } } }, 'message_start'),
        data({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, 'content_block_start'),
        data({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Xin ' } }, 'content_block_delta'),
        data({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'chào' } }, 'content_block_delta'),
        data({ type: 'content_block_stop', index: 0 }, 'content_block_stop'),
        data({ type: 'message_delta', delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 2 } }, 'message_delta'),
        data({ type: 'message_stop' }, 'message_stop')
      ])
    }
    if (p.endsWith('/responses')) {
      const item = { id: 'msg_1', type: 'message', status: 'completed', role: 'assistant', content: [{ type: 'output_text', text: 'Xin chào', annotations: [] }] }
      const response = (status, output) => ({ id: 'resp_1', object: 'response', created_at: 1, status, model, output, usage: status === 'completed' ? { input_tokens: 3, output_tokens: 2, total_tokens: 5, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } : null })
      return sse(res, [
        data({ type: 'response.created', sequence_number: 0, response: response('in_progress', []) }, 'response.created'),
        data({ type: 'response.output_item.added', sequence_number: 1, output_index: 0, item: { ...item, status: 'in_progress', content: [] } }, 'response.output_item.added'),
        data({ type: 'response.content_part.added', sequence_number: 2, item_id: 'msg_1', output_index: 0, content_index: 0, part: { type: 'output_text', text: '', annotations: [] } }, 'response.content_part.added'),
        data({ type: 'response.output_text.delta', sequence_number: 3, item_id: 'msg_1', output_index: 0, content_index: 0, delta: 'Xin ' }, 'response.output_text.delta'),
        data({ type: 'response.output_text.delta', sequence_number: 4, item_id: 'msg_1', output_index: 0, content_index: 0, delta: 'chào' }, 'response.output_text.delta'),
        data({ type: 'response.output_text.done', sequence_number: 5, item_id: 'msg_1', output_index: 0, content_index: 0, text: 'Xin chào' }, 'response.output_text.done'),
        data({ type: 'response.content_part.done', sequence_number: 6, item_id: 'msg_1', output_index: 0, content_index: 0, part: { type: 'output_text', text: 'Xin chào', annotations: [] } }, 'response.content_part.done'),
        data({ type: 'response.output_item.done', sequence_number: 7, output_index: 0, item }, 'response.output_item.done'),
        data({ type: 'response.completed', sequence_number: 8, response: response('completed', [item]) }, 'response.completed')
      ])
    }
    if (p.includes(':streamGenerateContent')) {
      return sse(res, [
        data({ candidates: [{ content: { parts: [{ text: 'Xin ' }], role: 'model' }, index: 0 }], modelVersion: model }),
        data({ candidates: [{ content: { parts: [{ text: 'chào' }], role: 'model' }, finishReason: 'STOP', index: 0 }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2, totalTokenCount: 5 }, modelVersion: model })
      ])
    }
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: { message: 'no route ' + p } }))
  })
})

function call (base, token, method, pathname, body) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? '' : JSON.stringify(body)
    const headers = { 'x-zadark-token': token, ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}) }
    const req = http.request(base + pathname, { method, headers }, (res) => {
      let raw = ''
      res.setEncoding('utf8')
      res.on('data', (c) => { raw += c })
      res.on('end', () => {
        let parsed = null
        try {
          parsed = String(res.headers['content-type'] || '').includes('ndjson') ? raw.trim().split(/\r?\n/).filter(Boolean).map(JSON.parse) : (raw ? JSON.parse(raw) : null)
        } catch (e) { parsed = raw }
        resolve({ status: res.statusCode, body: parsed })
      })
    })
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))

async function main () {
  console.log('node', process.version, 'dir', ltDir)
  const fakePort = await listen(fake)
  const f = `http://127.0.0.1:${fakePort}`
  process.env.ZADARK_CLOUD_TRANSLATE_BASE_URLS = JSON.stringify({
    anthropic: f, minimax: f, google: f + '/v1beta', openai: f + '/v1', xai: f + '/v1', mistral: f, deepseek: f + '/v1', groq: f + '/v1', openrouter: f + '/v1'
  })
  process.env.ZADARK_OLLAMA_URL = f + '/v1'
  process.env.ZADARK_LMSTUDIO_URL = 'http://127.0.0.1:1/v1'

  const backend = require(path.join(ltDir, 'backend'))
  const cloudAi = require(path.join(ltDir, 'cloud-ai'))
  const app = http.createServer(backend.route)
  const appUrl = `http://127.0.0.1:${await listen(app)}`
  const api = (method, pathname, body) => call(appUrl, backend.token, method, pathname, body)

  try {
    await cloudAi.loadPiAi()
    record('loadPiAi', true)
  } catch (error) {
    record('loadPiAi', false, error.code + ' ' + error.detail)
  }

  const providers = ['anthropic', 'google', 'openai', 'deepseek', 'openrouter', 'groq', 'xai', 'mistral', 'minimax']
  for (const provider of providers) {
    const bad = await api('POST', '/v1/cloud-translate/api-key', { provider, key: 'bad-key-0987654321' })
    record(`${provider} wrong key -> invalid_key`, bad.body && bad.body.code === 'invalid_key', JSON.stringify(bad.body && { code: bad.body.code, message: bad.body.message, check: bad.body.check }))
    const good = await api('POST', '/v1/cloud-translate/api-key', { provider, key: 'good-key-1234567890' })
    record(`${provider} good key check ok`, good.body && good.body.check && good.body.check.ok === true, JSON.stringify(good.body && (good.body.check || { code: good.body.code, message: good.body.message, detail: good.body.detail })))
    const translated = await api('POST', '/v1/translate', { engine: 'cloud', text: `Hello ${provider}`, target: 'vi' })
    record(`${provider} translate`, translated.body && translated.body.translation === 'Xin chào', JSON.stringify(translated.body && { translation: translated.body.translation, code: translated.body.code, message: translated.body.message, model: translated.body.model }))
    const streamed = await api('POST', '/v1/translate/stream', { engine: 'cloud', text: `Hello stream ${provider}`, target: 'vi' })
    const last = Array.isArray(streamed.body) ? streamed.body[streamed.body.length - 1] : streamed.body
    record(`${provider} stream`, last && last.type === 'done' && last.translation === 'Xin chào', JSON.stringify(last))
    const models = await api('GET', `/v1/cloud-translate/models?method=apikey&provider=${provider}`)
    record(`${provider} models list`, models.status === 200 && models.body && Array.isArray(models.body.models) && models.body.models.length > 0, `status ${models.status} n=${models.body && models.body.models && models.body.models.length} ${models.status !== 200 ? JSON.stringify(models.body) : ''}`)
  }

  // custom server
  const customOk = await api('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: f + '/v1', key: '', model: 'qwen3:8b' })
  record('custom server ok', customOk.body && customOk.body.check && customOk.body.check.ok === true, JSON.stringify(customOk.body && (customOk.body.check || customOk.body)))
  const customTr = await api('POST', '/v1/translate', { engine: 'cloud', text: 'Hello custom', target: 'vi' })
  record('custom translate', customTr.body && customTr.body.translation === 'Xin chào', JSON.stringify(customTr.body && { t: customTr.body.translation, code: customTr.body.code, msg: customTr.body.message }))
  const customDown = await api('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: 'http://127.0.0.1:1/v1', key: '', model: 'x' })
  record('custom server down -> clear error', customDown.body && customDown.body.check && customDown.body.check.ok === false, JSON.stringify(customDown.body && customDown.body.check))

  // local servers
  const servers = await api('GET', '/v1/cloud-translate/local-servers')
  const ollama = servers.body && servers.body.servers && servers.body.servers.find((s) => s.id === 'ollama')
  record('ollama probe', ollama && ollama.running === true, JSON.stringify(ollama))
  const sel = await api('POST', '/v1/cloud-translate/select', { method: 'localserver', provider: 'ollama' })
  record('ollama select', sel.body && sel.body.active && sel.body.active.provider === 'ollama', JSON.stringify(sel.body && (sel.body.active || sel.body)))
  const olTr = await api('POST', '/v1/translate', { engine: 'cloud', text: 'Hello ollama', target: 'vi' })
  record('ollama translate', olTr.body && olTr.body.translation === 'Xin chào', JSON.stringify(olTr.body && { t: olTr.body.translation, code: olTr.body.code }))

  // sign-ins up to the auth URL
  for (const method of ['openrouter-signin', 'chatgpt']) {
    const started = await api('POST', '/v1/cloud-translate/signin/start', { method })
    let host = ''
    try { host = new URL(started.body.authUrl).origin } catch (e) {}
    record(`${method} start -> auth url`, started.status === 200 && /^https:\/\/(openrouter\.ai|auth\.openai\.com)$/.test(host), `${started.status} ${host} ${started.status !== 200 ? JSON.stringify(started.body) : ''}`)
    if (started.body && started.body.loginId) {
      const cancelled = await api('POST', '/v1/cloud-translate/signin/cancel', { loginId: started.body.loginId })
      record(`${method} cancel`, cancelled.body && cancelled.body.success === true)
    }
  }
  const comparison = await api('GET', '/v1/cloud-translate/comparison')
  record('comparison rows', comparison.status === 200 && comparison.body && comparison.body.models && comparison.body.models.length > 0, `status ${comparison.status} n=${comparison.body && comparison.body.models && comparison.body.models.length}`)

  app.close()
  fake.close()
  fs.rmSync(tempDir, { recursive: true, force: true })
  const failed = results.filter((r) => !r.ok).length
  console.log(`SUMMARY ${results.length - failed}/${results.length} pass`)
  setTimeout(() => process.exit(failed ? 1 : 0), 200)
}

main().catch((error) => { console.error('HARNESS CRASH', error && error.stack); process.exit(2) })
