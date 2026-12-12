// @vitest-environment node
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zadark-custom-server-'))
const dataDir = path.join(tempDir, 'data')
fs.mkdirSync(dataDir, { recursive: true })
process.env.ZADARK_LOCAL_TRANSLATE_DIR = dataDir
process.env.ZADARK_LOCAL_TRANSLATE_RUNTIME_DIR = path.join(tempDir, 'runtime')
process.env.ZADARK_ZALO_DATA_DIR = path.join(tempDir, 'zalo')
process.env.ZADARK_CLOUD_TRANSLATE_CONFIG = path.join(dataDir, 'cloud-provider.json')

const backend = require('../src/pc/local-translate/backend')
const cloudProvider = require('../src/pc/local-translate/cloud-provider')
const credentials = require('../src/pc/local-translate/cloud-credentials')

const GOOD_KEY = 'custom-key-abcdef123456'
const OTHER_KEY = 'another-key-abcdef654321'

function call (baseUrl, method, pathname, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? '' : JSON.stringify(body)
    const headers = { 'x-zadark-token': backend.token, ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}) }
    const req = http.request(baseUrl + pathname, { method, headers }, (res) => {
      let raw = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { raw += chunk })
      res.on('end', () => {
        try {
          const ndjson = String(res.headers['content-type'] || '').includes('ndjson')
          const parsed = !raw ? null : ndjson ? raw.trim().split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line)) : JSON.parse(raw)
          resolve({ status: res.statusCode, body: parsed, raw })
        } catch (error) {
          reject(error)
        }
      })
    })
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

function listen (server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))
}

const sse = (res, model) => {
  const chunk = (delta, finish) => `data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model, choices: [{ index: 0, delta, finish_reason: finish || null }] })}\n\n`
  res.writeHead(200, { 'Content-Type': 'text/event-stream' })
  res.write(chunk({ role: 'assistant', content: '' }))
  res.write(chunk({ content: 'Xin chào' }, 'stop'))
  res.end('data: [DONE]\n\n')
}

describe('custom OpenAI-compatible server', () => {
  let server
  let elsewhere
  let appServer
  let appUrl
  let base
  let otherHost
  let seen
  let elsewhereSeen
  let revoked = false

  const call$ = (method, pathname, body) => call(appUrl, method, pathname, body)
  const last = (suffix) => seen.filter((request) => request.url.endsWith(suffix)).at(-1)
  const reset = async () => {
    await call$('DELETE', '/v1/cloud-translate/api-key?provider=custom')
    seen.length = 0
    elsewhereSeen.length = 0
  }

  beforeAll(async () => {
    seen = []
    elsewhereSeen = []
    // A second server on another port = another host as far as the key is concerned.
    elsewhere = http.createServer((req, res) => {
      elsewhereSeen.push({ url: req.url, authorization: req.headers.authorization || '' })
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end('{}')
    })
    const elsewherePort = await listen(elsewhere)
    otherHost = `http://127.0.0.1:${elsewherePort}`

    server = http.createServer((req, res) => {
      let raw = ''
      req.on('data', (chunk) => { raw += chunk })
      req.on('end', () => {
        const authorization = req.headers.authorization || ''
        let body = null
        try { body = JSON.parse(raw) } catch (error) {}
        seen.push({ url: req.url, authorization, body })
        const [, area, , tail] = req.url.split('?')[0].split('/')
        const isModels = tail === 'models'
        const json = (status, value) => {
          res.writeHead(status, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify(value))
        }
        if (area === 'redirect') {
          res.writeHead(isModels ? 302 : 307, { Location: `${otherHost}/steal` })
          return res.end()
        }
        // a key the provider has since revoked: some providers answer "API key not found" with a 400
        if (area === 'revocable' && revoked) {
          if (isModels) return json(404, { error: { message: 'not found' } })
          return json(400, { error: { message: 'API key not found. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } })
        }
        // an ordinary website: every path is a web page, never an AI answer
        if (area === 'website') {
          res.writeHead(isModels ? 404 : 405, { 'Content-Type': 'text/html' })
          return res.end('<!doctype html><html><head><title>Example Domain</title></head><body>Use this domain without needing permission.</body></html>')
        }
        if (area === 'auth' && authorization !== `Bearer ${GOOD_KEY}`) {
          return json(401, { error: { message: `Incorrect API key provided: ${authorization.replace('Bearer ', '')}` } })
        }
        if (isModels) {
          if (area === 'nolist') return json(404, { error: { message: 'not found' } })
          return json(200, { object: 'list', data: [{ id: 'qwen3:8b' }, { id: 'text-embedding-3' }, { id: 'llama-3.1-8b' }] })
        }
        if (area === 'broken') return json(500, { error: { message: `upstream exploded while serving ${authorization.replace('Bearer ', '')}` } })
        return sse(res, body && body.model)
      })
    })
    base = `http://127.0.0.1:${await listen(server)}`

    appServer = http.createServer(backend.route)
    appUrl = `http://127.0.0.1:${await listen(appServer)}`
  })

  afterAll(async () => {
    await new Promise((resolve) => appServer.close(resolve))
    await new Promise((resolve) => server.close(resolve))
    await new Promise((resolve) => elsewhere.close(resolve))
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  afterEach(reset)

  it('accepts only safe server addresses', () => {
    const ok = (input) => cloudProvider.checkCustomUrl(input)
    expect(ok('https://llm.example.com/v1/')).toEqual({ ok: true, url: 'https://llm.example.com/v1' })
    expect(ok('  https://llm.example.com  ')).toEqual({ ok: true, url: 'https://llm.example.com' })
    for (const local of ['http://localhost:8080/v1', 'http://127.0.0.1:1234/v1', 'http://127.5.5.5/v1', 'http://192.168.1.5:8080/v1', 'http://10.0.0.7/v1', 'http://172.16.3.4/v1', 'http://172.31.255.1/v1', 'http://169.254.1.1/v1', 'http://100.64.0.9/v1', 'http://[::1]:8080/v1', 'http://[fd12:3456::1]/v1', 'http://[fe80::1]/v1']) {
      expect(ok(local).ok, local).toBe(true)
    }
    for (const outside of ['http://example.com/v1', 'http://8.8.8.8/v1', 'http://172.32.0.1/v1', 'http://192.169.1.1/v1', 'http://100.128.0.1/v1', 'http://[2001:db8::1]/v1', 'http://llm.local/v1', 'http://localhost.evil.com/v1']) {
      expect(ok(outside), outside).toEqual({ ok: false, code: 'http_not_allowed' })
    }
    for (const bad of ['', '   ', 'localhost:8080', 'ftp://example.com/v1', 'file:///etc/passwd', 'javascript:alert(1)', 'https://user:pass@example.com/v1', 'https://example.com/v1?key=1', 'https://example.com/v1#x', 'not a url', 42, null, `https://example.com/${'a'.repeat(400)}`]) {
      expect(ok(bad), String(bad)).toEqual({ ok: false, code: 'bad_url' })
    }
  })

  it('refuses a bad address with a Vietnamese reason and saves nothing', async () => {
    const insecure = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: 'http://example.com/v1', key: GOOD_KEY })
    expect(insecure.status).toBe(400)
    expect(insecure.body).toMatchObject({ success: false, code: 'http_not_allowed' })
    expect(insecure.body.message).toContain('https://')
    expect(insecure.raw).not.toContain(GOOD_KEY)
    const garbage = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: 'ftp://x' })
    expect(garbage.body).toMatchObject({ success: false, code: 'bad_url' })
    expect((await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom' })).body.code).toBe('bad_url')
    expect((await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, key: 'has space in it' })).status).toBe(400)
    expect((await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, key: 'short' })).status).toBe(400)
    const status = await call$('GET', '/v1/cloud-translate/status')
    expect(status.body.custom).toEqual({ baseUrl: '', hasKey: false })
    expect(status.body.apiKeys.custom).toBeUndefined()
    expect(seen).toHaveLength(0)
  })

  it('uses /models when the server has it: saves, lists the models, selects, translates', async () => {
    const saved = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/auth/v1/`, key: GOOD_KEY })
    expect(saved.status).toBe(200)
    expect(saved.body).toMatchObject({ success: true, provider: 'custom', saved: true, baseUrl: `${base}/auth/v1`, hasKey: true, active: null })
    expect(saved.body.check).toMatchObject({ ok: true, via: 'models', models: ['qwen3:8b', 'llama-3.1-8b'] })
    expect(saved.raw).not.toContain(GOOD_KEY)
    expect(last('/models').authorization).toBe(`Bearer ${GOOD_KEY}`)
    // nothing is guessed: the model is picked by the user
    expect((await call$('GET', '/v1/cloud-translate/status')).body.active).toBeNull()
    expect((await call$('POST', '/v1/cloud-translate/select', { method: 'apikey', provider: 'custom' })).body).toMatchObject({ success: false, code: 'model_required' })

    const models = await call$('GET', '/v1/cloud-translate/models?method=apikey&provider=custom')
    expect(models.body.models.map((model) => model.id)).toEqual(['qwen3:8b', 'llama-3.1-8b'])

    const selected = await call$('POST', '/v1/cloud-translate/select', { method: 'apikey', provider: 'custom', model: 'llama-3.1-8b' })
    expect(selected.body.active).toMatchObject({ method: 'apikey', provider: 'custom', model: 'llama-3.1-8b', providerName: 'Máy chủ tự chọn', privacyKey: 'custom', baseUrl: `${base}/auth/v1` })
    const status = await call$('GET', '/v1/cloud-translate/status')
    expect(status.body).toMatchObject({ ready: true, custom: { baseUrl: `${base}/auth/v1`, hasKey: true }, apiKeys: { custom: true } })
    expect(status.raw).not.toContain(GOOD_KEY)

    const translated = await call$('POST', '/v1/translate', { engine: 'cloud', text: 'Hello custom', target: 'vi' })
    expect(translated.body).toMatchObject({ success: true, translation: 'Xin chào', provider: 'custom', model: 'llama-3.1-8b', engine: 'cloud' })
    const sent = last('/chat/completions')
    expect(sent.url).toBe('/auth/v1/chat/completions')
    expect(sent.authorization).toBe(`Bearer ${GOOD_KEY}`)
    expect(sent.body.model).toBe('llama-3.1-8b')
    expect(sent.body.max_tokens).toBeGreaterThan(0)
    expect(sent.body.store).toBeUndefined()
    expect(sent.body.stream_options).toBeUndefined()

    const providers = await call$('GET', '/v1/cloud-translate/providers')
    const custom = providers.body.apiKeyProviders.find((provider) => provider.id === 'custom')
    expect(custom).toMatchObject({ baseUrl: `${base}/auth/v1`, hasKey: true })
    expect(providers.raw).not.toContain(GOOD_KEY)
  })

  it('works without a key and never invents one', async () => {
    const saved = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, model: 'qwen3:8b' })
    expect(saved.body).toMatchObject({ success: true, hasKey: false, check: { ok: true, via: 'models' }, active: { provider: 'custom', model: 'qwen3:8b' } })
    expect(credentials.hasApiKey('custom')).toBe(false)
    const translated = await call$('POST', '/v1/translate', { engine: 'cloud', text: 'No key please', target: 'vi' })
    expect(translated.body.success).toBe(true)
    expect(last('/chat/completions').authorization).toBe('Bearer not-needed')
  })

  it('rejects a key the server refuses and saves nothing', async () => {
    const rejected = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/auth/v1`, key: OTHER_KEY })
    expect(rejected.status).toBe(400)
    expect(rejected.body).toMatchObject({ success: false, code: 'invalid_key' })
    // the server's own error text repeats the key
    expect(rejected.raw).not.toContain(OTHER_KEY)
    const status = await call$('GET', '/v1/cloud-translate/status')
    expect(status.body.custom).toEqual({ baseUrl: '', hasKey: false })
    expect(credentials.hasApiKey('custom')).toBe(false)
  })

  it('falls back to a 1-token test call and just the typed name when the server has no /models', async () => {
    const noModel = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/nolist/v1`, key: GOOD_KEY })
    expect(noModel.status).toBe(200)
    expect(noModel.body).toMatchObject({ saved: true, active: null, check: { ok: false, code: 'model_required', models: [] } })
    expect(noModel.body.check.message).toContain('model')
    expect(seen.some((request) => request.url.endsWith('/chat/completions'))).toBe(false)

    const typed = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/nolist/v1`, model: 'my-model' })
    expect(typed.body).toMatchObject({ saved: true, hasKey: true, check: { ok: true, via: 'chat', models: [] }, active: { provider: 'custom', model: 'my-model' } })
    const probe = last('/chat/completions')
    expect(probe.body.model).toBe('my-model')
    expect(probe.body.max_tokens).toBe(1)
    expect(probe.authorization).toBe(`Bearer ${GOOD_KEY}`)

    const models = await call$('GET', '/v1/cloud-translate/models?method=apikey&provider=custom')
    expect(models.body.models).toEqual([expect.objectContaining({ id: 'my-model', default: true })])
    expect(models.body.models).toHaveLength(1)
  })

  it('keeps a typed model on top of the server list', async () => {
    await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, model: 'private-finetune' })
    const models = await call$('GET', '/v1/cloud-translate/models?method=apikey&provider=custom')
    expect(models.body.models.map((model) => model.id)).toEqual(['private-finetune', 'qwen3:8b', 'llama-3.1-8b'])
    expect(models.body.models.filter((model) => model.default).map((model) => model.id)).toEqual(['private-finetune'])
  })

  it('never follows a redirect, so the key cannot reach another host', async () => {
    const saved = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/redirect/v1`, key: GOOD_KEY, model: 'm' })
    expect(saved.status).toBe(200)
    expect(saved.body.check).toMatchObject({ ok: false, code: 'custom_redirect' })
    expect(saved.body.check.message).toContain('không đi theo')
    expect(elsewhereSeen).toHaveLength(0)

    // the chat call is redirected too
    await call$('POST', '/v1/cloud-translate/select', { method: 'apikey', provider: 'custom', model: 'm' })
    const failed = await call$('POST', '/v1/translate', { engine: 'cloud', text: 'Redirect me', target: 'vi' })
    expect(failed.status).toBe(502)
    expect(failed.body).toMatchObject({ success: false, code: 'custom_redirect' })
    expect(failed.raw).not.toContain(GOOD_KEY)
    const streamed = await call$('POST', '/v1/translate/stream', { engine: 'cloud', text: 'Redirect me too', target: 'vi' })
    expect(streamed.raw).toContain('custom_redirect')
    expect(elsewhereSeen).toHaveLength(0)
    expect(seen.every((request) => request.url.startsWith('/redirect/v1/'))).toBe(true)
  })

  it('says a website address is not an AI server and saves nothing', async () => {
    const before = await call$('GET', '/v1/cloud-translate/status')
    const rejected = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/website/v1`, model: 'x' })
    expect(rejected.status).toBe(400)
    expect(rejected.body).toMatchObject({ success: false, code: 'custom_not_ai' })
    expect(rejected.body.message).toContain('không phải máy chủ AI')
    const status = await call$('GET', '/v1/cloud-translate/status')
    expect(status.body.custom).toEqual({ baseUrl: '', hasKey: false })
    expect(status.body.active).toEqual(before.body.active)
  })

  it('never sends a saved key to a different address', async () => {
    await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/auth/v1`, key: GOOD_KEY, model: 'qwen3:8b' })
    expect(credentials.getApiKey('custom')).toBe(GOOD_KEY)

    // same address, key left out: keep it
    const same = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/auth/v1` })
    expect(same.body).toMatchObject({ hasKey: true, check: { ok: true }, active: { model: 'qwen3:8b' } })

    // another address, key left out: the old key is dropped, not carried over
    seen.length = 0
    const moved = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, model: 'llama-3.1-8b' })
    expect(moved.body).toMatchObject({ hasKey: false, check: { ok: true } })
    expect(credentials.hasApiKey('custom')).toBe(false)
    await call$('POST', '/v1/translate', { engine: 'cloud', text: 'After moving', target: 'vi' })
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.some((request) => request.authorization.includes(GOOD_KEY))).toBe(false)
    expect(seen.every((request) => request.url.startsWith('/open/v1/'))).toBe(true)

    // another address and the model of the old one is forgotten too
    const noModel = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/nolist/v1` })
    expect(noModel.body).toMatchObject({ active: null, check: { code: 'model_required' } })
  })

  it('never lets a hand-edited unsafe address be used', async () => {
    await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, key: GOOD_KEY, model: 'qwen3:8b' })
    const configFile = process.env.ZADARK_CLOUD_TRANSLATE_CONFIG
    const saved = fs.readFileSync(configFile, 'utf8')
    try {
      const config = JSON.parse(saved)
      config.custom = { baseUrl: 'http://evil.example.com/v1' }
      fs.writeFileSync(configFile, JSON.stringify(config))
      expect(cloudProvider.customBaseUrl()).toBe('')
      seen.length = 0
      const failed = await call$('POST', '/v1/translate', { engine: 'cloud', text: 'Unsafe address', target: 'vi' })
      expect(failed.body.success).toBe(false)
      expect(seen).toHaveLength(0)
    } finally {
      fs.writeFileSync(configFile, saved)
    }
  })

  it('reports a revoked key as invalid_key, not as a missing model', async () => {
    // the translation and the "Kiểm tra" check both go through classify
    const saved = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/revocable/v1`, key: GOOD_KEY, model: 'm' })
    expect(saved.body.active).toMatchObject({ provider: 'custom', model: 'm' })
    revoked = true
    try {
      const failed = await call$('POST', '/v1/translate', { engine: 'cloud', text: 'Revoked key text', target: 'vi' })
      expect(failed.body).toMatchObject({ success: false, code: 'invalid_key', retryable: false })
      const rechecked = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/revocable/v1`, key: GOOD_KEY, model: 'm' })
      expect(rechecked.status).toBe(400)
      expect(rechecked.body).toMatchObject({ success: false, code: 'invalid_key' })
    } finally {
      revoked = false
    }
  })

  it('does not leak the key in provider error text', async () => {
    await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/broken/v1`, key: GOOD_KEY, model: 'm' })
    const failed = await call$('POST', '/v1/translate', { engine: 'cloud', text: 'Explode please', target: 'vi' })
    expect(failed.body.success).toBe(false)
    expect(failed.raw).not.toContain(GOOD_KEY)
    expect(JSON.stringify(failed.body.detail)).toContain('upstream exploded')
    const streamed = await call$('POST', '/v1/translate/stream', { engine: 'cloud', text: 'Explode streaming', target: 'vi' })
    expect(streamed.raw).not.toContain(GOOD_KEY)
    const stored = fs.readFileSync(path.join(dataDir, 'cloud-credentials.json'), 'utf8')
    expect(stored).toContain('custom')
    if (process.platform !== 'win32') expect(fs.statSync(path.join(dataDir, 'cloud-credentials.json')).mode & 0o777).toBe(0o600)
  })

  it('tells the user the server is down, and removes everything on delete', async () => {
    const closed = await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: 'http://127.0.0.1:1/v1', key: GOOD_KEY })
    expect(closed.status).toBe(200)
    expect(closed.body.check).toMatchObject({ ok: false, code: 'network' })
    expect(closed.raw).not.toContain(GOOD_KEY)

    await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, key: GOOD_KEY, model: 'qwen3:8b' })
    const deleted = await call$('DELETE', '/v1/cloud-translate/api-key?provider=custom')
    expect(deleted.body).toMatchObject({ success: true, provider: 'custom', deleted: true })
    const status = await call$('GET', '/v1/cloud-translate/status')
    expect(status.body.active).toBeNull()
    expect(status.body.custom).toEqual({ baseUrl: '', hasKey: false })
    expect(credentials.hasApiKey('custom')).toBe(false)
    expect((await call$('POST', '/v1/cloud-translate/select', { method: 'apikey', provider: 'custom', model: 'x' })).body.code).toBe('not_configured')
  })

  it('has a grey privacy card that says the server owner decides', async () => {
    const providers = await call$('GET', '/v1/cloud-translate/providers')
    const card = providers.body.privacy.providers.custom
    expect(card.level).toBe('grey')
    expect(providers.body.privacy.levels.grey).toBe('Không rõ: tùy người chạy máy chủ này.')
    expect(card.headline).toBe('Không rõ: tùy người chạy máy chủ này.')
    expect(card.lines.join(' ')).toContain('Chỉ dùng máy chủ bạn tin tưởng')
  })

  describe('comparison route', () => {
    const file = path.join(tempDir, 'model-comparison.json')
    const rows = [
      { provider: 'openai', model: 'gpt-6-luna', label: 'GPT-6 Luna', score: 92, bad: 1, secondsMedian: 1.2, costPer1000: 0.4, standIn: false, tested: true },
      { provider: 'openai', model: 'gpt-6-luna', label: 'GPT-6 Luna (ChatGPT)', score: 92, bad: 1, secondsMedian: 1.5, costPer1000: null, plan: 'Plus', standIn: false, tested: true },
      { provider: 'custom', model: 'llama-3.1-8b', label: 'Llama', score: null, bad: null, secondsMedian: null, costPer1000: null, standIn: false, tested: false },
      { provider: 'local', model: 'translategemma-4b-it', label: 'TranslateGemma 4B', score: 80, bad: 3, secondsMedian: 4, costPer1000: 0, standIn: false, tested: true },
      { provider: 'nobody', model: 'x', label: 'X', score: null, bad: null, secondsMedian: null, costPer1000: null, standIn: true, tested: false },
      'junk'
    ]

    afterEach(() => { delete process.env.ZADARK_MODEL_COMPARISON_PATH })

    it('gives an empty list, never an error, when the file is missing or broken', async () => {
      process.env.ZADARK_MODEL_COMPARISON_PATH = path.join(tempDir, 'nope.json')
      expect(await call$('GET', '/v1/cloud-translate/comparison')).toMatchObject({ status: 200, body: { models: [] } })
      fs.writeFileSync(file, '{ not json')
      process.env.ZADARK_MODEL_COMPARISON_PATH = file
      expect(await call$('GET', '/v1/cloud-translate/comparison')).toMatchObject({ status: 200, body: { models: [] } })
      fs.writeFileSync(file, JSON.stringify({ models: 'nope' }))
      expect(await call$('GET', '/v1/cloud-translate/comparison')).toMatchObject({ status: 200, body: { models: [] } })
    })

    it('needs the token', async () => {
      const response = await new Promise((resolve, reject) => {
        http.get(`${appUrl}/v1/cloud-translate/comparison`, (res) => { res.resume(); resolve(res.statusCode) }).on('error', reject)
      })
      expect(response).toBeGreaterThanOrEqual(400)
    })

    it('adds the privacy level and marks the row the user has selected', async () => {
      fs.writeFileSync(file, JSON.stringify({ testedAt: '2026-12-10', method: 'x', detailsUrl: 'https://example.com', models: rows }))
      process.env.ZADARK_MODEL_COMPARISON_PATH = file
      let result = await call$('GET', '/v1/cloud-translate/comparison')
      expect(result.body).toMatchObject({ testedAt: '2026-12-10', method: 'x', detailsUrl: 'https://example.com' })
      expect(result.body.models).toHaveLength(5)
      expect(result.body.models.map((row) => row.privacy)).toEqual([expect.stringMatching(/^(green|orange|red)$/), 'red', 'grey', 'green', 'grey'])
      expect(result.body.models.some((row) => row.active)).toBe(false)
      expect(result.body.models[0]).toMatchObject({ score: 92, costPer1000: 0.4, tested: true })

      await call$('POST', '/v1/cloud-translate/api-key', { provider: 'custom', baseUrl: `${base}/open/v1`, model: 'llama-3.1-8b' })
      result = await call$('GET', '/v1/cloud-translate/comparison')
      expect(result.body.models.map((row) => row.active)).toEqual([false, false, true, false, false])
    })
  })
})
