// @vitest-environment node
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zadark-notes-'))
const dataDir = path.join(tempDir, 'data')
fs.mkdirSync(dataDir, { recursive: true })
process.env.ZADARK_LOCAL_TRANSLATE_DIR = dataDir
process.env.ZADARK_LOCAL_TRANSLATE_RUNTIME_DIR = path.join(tempDir, 'runtime')
process.env.ZADARK_ZALO_DATA_DIR = path.join(tempDir, 'zalo')
process.env.ZADARK_CLOUD_TRANSLATE_CONFIG = path.join(dataDir, 'cloud-provider.json')
process.env.ZADARK_CLOUD_TRANSLATE_CREDENTIALS = path.join(dataDir, 'cloud-credentials.json')

const backend = require('../src/pc/local-translate/backend')
const cloudAi = require('../src/pc/local-translate/cloud-ai')
const cloudProvider = require('../src/pc/local-translate/cloud-provider')
const credentials = require('../src/pc/local-translate/cloud-credentials')
const speedStats = require('../src/pc/local-translate/speed-stats')

function call (baseUrl, pathname) {
  return new Promise((resolve, reject) => {
    http.get(baseUrl + pathname, { headers: { 'x-zadark-token': backend.token } }, (res) => {
      let raw = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { raw += chunk })
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(raw), raw }))
    }).on('error', reject)
  })
}

const jwt = (claims) => `${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature-part`

describe('a wrong key is never reported as a missing model', () => {
  const classify = (text, method = 'apikey') => cloudAi.classify(text, { method })

  it('says invalid_key for every wording providers use for a bad key', () => {
    for (const text of [
      '400 {"error":{"message":"API key not found. Please pass a valid API key.","status":"INVALID_ARGUMENT"}}',
      '{"error":{"code":400,"message":"API key expired. Please renew the API key.","status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}',
      '401: {"message":"User not found.","code":401}',
      '401: {"message":"Missing Authentication header","code":401}',
      'xai API error (400): 400 "Incorrect API key provided. You can obtain an API key from https://console.x.ai."',
      'Invalid API Key',
      'login fail: Please carry the API secret key in the Authorization field',
      'Authentication Fails, Your api key: ****cdef is invalid',
      'The API key was revoked',
      'Bad credentials'
    ]) {
      expect(classify(text), text).toBe('invalid_key')
    }
  })

  it('still says model_not_found when only the model is missing', () => {
    for (const text of [
      '404 {"error":{"message":"The model `gpt-9` does not exist or you do not have access to it."}}',
      '404 model not found',
      'No endpoints found for openai/gpt-9.',
      'models/gemini-9 is not found for API version v1beta'
    ]) {
      expect(classify(text), text).toBe('model_not_found')
    }
  })

  it('says signin_expired, not invalid_key, for a sign-in', () => {
    expect(classify('401 User not found.', 'openrouter-signin')).toBe('signin_expired')
    expect(classify('401 Unauthorized', 'chatgpt')).toBe('signin_expired')
  })
})

describe('sign-in account name, speed estimates, comparison rows', () => {
  let appServer
  let appUrl
  const comparisonFile = path.join(tempDir, 'model-comparison.json')

  beforeAll(async () => {
    appServer = http.createServer(backend.route)
    await new Promise((resolve) => appServer.listen(0, '127.0.0.1', resolve))
    appUrl = `http://127.0.0.1:${appServer.address().port}`
    fs.writeFileSync(comparisonFile, JSON.stringify({
      testedAt: '2026-12-12',
      models: [
        { provider: 'chatgpt', model: 'gpt-6-luna', label: 'GPT-6 Luna', score: 4.5, bad: 3, secondsMedian: 2.2, costPer1000: null, plan: true, standIn: false, tested: true },
        { provider: 'openai', model: 'gpt-6-luna', label: 'GPT-6 Luna', score: 4.5, bad: 3, secondsMedian: 2.2, costPer1000: 0.035, standIn: false, tested: true },
        { provider: 'openrouter', model: 'openai/gpt-6-luna', label: 'GPT-6 Luna', score: 4.5, bad: 3, secondsMedian: 2.2, costPer1000: 0.035, testedVia: 'ChatGPT', standIn: true, tested: true },
        { provider: 'xai', model: 'grok-4.7', label: 'Grok 4.7', score: 4.62, bad: 0, secondsMedian: 3.2, costPer1000: null, testedVia: 'Kiro', standIn: true, tested: true },
        { provider: 'groq', model: 'openai/gpt-oss-120b', label: 'GPT OSS 120B', score: null, bad: null, secondsMedian: null, costPer1000: null, standIn: false, tested: false }
      ]
    }))
    process.env.ZADARK_MODEL_COMPARISON_PATH = comparisonFile
  })

  afterAll(async () => {
    delete process.env.ZADARK_MODEL_COMPARISON_PATH
    await new Promise((resolve) => appServer.close(resolve))
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  it('shows the e-mail of a ChatGPT sign-in and never a token', async () => {
    expect((await call(appUrl, '/v1/cloud-translate/status')).body.signIn).toEqual({
      chatgpt: { signedIn: false, expires: null, account: null },
      'openrouter-signin': { signedIn: false, expires: null, account: null }
    })
    const access = jwt({ 'https://api.openai.com/auth': { chatgpt_account_id: 'acct-0123456789' }, 'https://api.openai.com/profile': { email: 'someone@example.com' } })
    const store = new credentials.OAuthCredentialStore()
    await store.modify('openai', () => ({ type: 'oauth', access, refresh: 'refresh-token-abcdef123456', expires: Date.now() + 3600000, accountId: 'acct-0123456789' }))
    // OpenRouter's "token" is an API key, not a JWT: no name
    await store.modify('openrouter', () => ({ type: 'oauth', access: 'sk-or-v1-abcdef0123456789abcdef', refresh: '', expires: Number.MAX_SAFE_INTEGER }))

    const status = await call(appUrl, '/v1/cloud-translate/status')
    expect(status.body.signIn.chatgpt).toMatchObject({ signedIn: true, account: 'someone@example.com' })
    expect(status.body.signIn['openrouter-signin']).toMatchObject({ signedIn: true, account: null })
    for (const secret of [access, 'refresh-token-abcdef123456', 'acct-0123456789', 'sk-or-v1-abcdef0123456789abcdef']) expect(status.raw).not.toContain(secret)

    // a token without a name claim gives null, not an error
    await store.modify('openai', () => ({ type: 'oauth', access: jwt({ sub: 'x' }), refresh: 'refresh-token-abcdef123456', expires: Date.now() + 3600000 }))
    expect((await call(appUrl, '/v1/cloud-translate/status')).body.signIn.chatgpt.account).toBeNull()
    await store.delete('openai')
    await store.delete('openrouter')
  })

  it('gives the test time as an estimate until the model was timed on this computer', async () => {
    const providers = (await call(appUrl, '/v1/cloud-translate/providers')).body
    const speed = (provider, id) => providers.apiKeyProviders.find((entry) => entry.id === provider).models.find((model) => model.id === id).speed
    expect(speed('xai', 'grok-4.7')).toEqual({ count: 0, medianMs: null, medianSeconds: null, estimate: { seconds: 3.2, label: 'Ước tính ~3,2 giây (đo khi thử)', source: 'test' } })
    expect(speed('openrouter', 'openai/gpt-6-luna').estimate.seconds).toBe(2.2)
    // a model the test has no time for has no estimate
    expect(speed('groq', 'openai/gpt-oss-120b')).toEqual({ count: 0, medianMs: null, medianSeconds: null })
    expect(speed('mistral', 'mistral-large-4')).toEqual({ count: 0, medianMs: null, medianSeconds: null })

    const all = (await call(appUrl, '/v1/translate/speed')).body
    expect(all.estimates).toMatchObject({
      'chatgpt:gpt-6-luna': { seconds: 2.2 },
      'openai:gpt-6-luna': { seconds: 2.2 },
      'openrouter:openai/gpt-6-luna': { seconds: 2.2 },
      'xai:grok-4.7': { seconds: 3.2 }
    })
    expect(Object.keys(all.estimates)).not.toContain('groq:openai/gpt-oss-120b')

    // the active choice carries it too, until a real timing exists; then the real one wins
    cloudProvider.saveSelection({ method: 'apikey', provider: 'xai', model: 'grok-4.7' })
    credentials.setApiKey('xai', 'xai-key-0123456789abcdef')
    expect((await call(appUrl, '/v1/cloud-translate/status')).body.active.speed.estimate.seconds).toBe(3.2)
    speedStats.recordSpeed('xai:grok-4.7', 1800)
    const measured = (await call(appUrl, '/v1/cloud-translate/status')).body.active.speed
    expect(measured).toMatchObject({ count: 1, medianSeconds: 1.8 })
    expect(measured.estimate).toBeUndefined()
    cloudProvider.clearSelection()
    credentials.deleteApiKey('xai')
  })

  it('has no estimate when the comparison file is missing', async () => {
    process.env.ZADARK_MODEL_COMPARISON_PATH = path.join(tempDir, 'nope.json')
    try {
      expect((await call(appUrl, '/v1/translate/speed')).body.estimates).toEqual({})
      const providers = (await call(appUrl, '/v1/cloud-translate/providers')).body
      expect(providers.apiKeyProviders.every((provider) => provider.models.every((model) => model.speed.estimate === undefined))).toBe(true)
    } finally {
      process.env.ZADARK_MODEL_COMPARISON_PATH = comparisonFile
    }
  })
})

describe('the shipped model-comparison.json', () => {
  const file = JSON.parse(fs.readFileSync(cloudProvider.COMPARISON_PATH, 'utf8'))
  const row = (provider, model) => file.models.find((entry) => entry.provider === provider && entry.model === model)

  it('has a display name for every row, not a raw route id', () => {
    for (const entry of file.models) {
      expect(typeof entry.label, `${entry.provider}:${entry.model}`).toBe('string')
      expect(entry.label.trim().length).toBeGreaterThan(0)
      expect(entry.label, `${entry.provider}:${entry.model}`).not.toMatch(/^[a-z0-9.-]+\/|:free$|^[a-z]+-[a-z0-9.-]+-[a-z0-9.-]+$/)
    }
    expect(row('openrouter', 'google/gemma-4-31b-it:free').label).toBe('Gemma 4 31B (free)')
    expect(row('google', 'gemini-3.8-flash').label).toBe('Gemini 3.8 Flash')
  })

  it('counts the same model on another route as tested, and says where it was tested', () => {
    const luna = row('openai', 'gpt-6-luna')
    const astra = row('openai', 'gpt-6.3-astra')
    const sonnet = row('anthropic', 'claude-sonnet-5-5')
    for (const [copy, original, via] of [
      [row('openrouter', 'openai/gpt-6-luna'), luna, 'ChatGPT'],
      [row('openrouter', 'openai/gpt-6.3-astra'), astra, 'ChatGPT'],
      [row('openrouter', 'anthropic/claude-sonnet-5.5'), sonnet, 'Anthropic']
    ]) {
      expect(copy).toMatchObject({ tested: true, standIn: true, testedVia: via, score: original.score, secondsMedian: original.secondsMedian, bad: original.bad, costPer1000: original.costPer1000 })
    }
    expect(row('deepseek', 'deepseek-flash')).toMatchObject({ tested: true, testedVia: 'Mistral', label: 'DeepSeek V4.1 Flash' })
    expect(row('xai', 'grok-4.7')).toMatchObject({ tested: true, testedVia: 'Kiro' })
    expect(row('mistral', 'mistral-large-4')).toMatchObject({ tested: true, score: 4.31, standIn: false })
    // different model (V4, not V4.1), Mistral Small and untested ones stay untested
    for (const [provider, model] of [['openrouter', 'deepseek/deepseek-v4-flash'], ['openrouter', 'google/gemini-3.8-flash'], ['openrouter', 'google/gemma-4-31b-it:free'], ['mistral', 'mistral-small-latest'], ['groq', 'openai/gpt-oss-120b']]) {
      expect(row(provider, model)).toMatchObject({ tested: false, score: null, secondsMedian: null })
      expect(row(provider, model).testedVia).toBeUndefined()
    }
  })

  it('agrees with the quality numbers and tags the providers show', () => {
    for (const entry of file.models.filter((candidate) => candidate.provider !== 'local' && candidate.provider !== 'chatgpt')) {
      const quality = cloudProvider.qualityFor(entry.provider, entry.model)
      expect(quality.rating, `${entry.provider}:${entry.model}`).toBe(entry.tested ? entry.score : null)
      if (entry.testedVia) expect(quality.testedVia).toBe(entry.testedVia)
    }
    // "Khuyên dùng" / "Tốt nhất" only on tested models
    for (const [provider, info] of Object.entries(cloudProvider.API_KEY_PROVIDERS)) {
      for (const model of info.models.filter((candidate) => cloudProvider.recommendedOf(candidate))) {
        expect(row(provider, model.id).tested, `${provider}:${model.id}`).toBe(true)
      }
    }
  })
})
