/* global AbortController */
// Cloud AI client: sign-ins, API keys, local AI servers and chat requests, all through pi-ai.
// pi-ai is ESM-only, so it is loaded with `await import()` the first time it is needed.
// It needs Node 22.19+, but Zalo for Windows runs Electron 22 (Node 16): there the build's
// `pi-ai-node16.js` (pi-ai bundled for Node 16 with the web APIs it lacks, see node16/) is loaded instead.
const credentials = require('./cloud-credentials')
const cloudProvider = require('./cloud-provider')

const NATIVE_PI_AI = (([major, minor]) => major > 22 || (major === 22 && minor >= 19))(process.versions.node.split('.').map(Number))
let node16Bundle = null

function piAiNode16 () {
  if (!node16Bundle) node16Bundle = require('./pi-ai-node16.js')
  return node16Bundle
}

// Node 16 has no fetch: the bundle's polyfill stands in for it.
function webFetch (input, init) {
  return NATIVE_PI_AI ? fetch(input, init) : piAiNode16().fetch(input, init)
}

const REDACTED = '[đã ẩn]'
const KEY_CHECK_TIMEOUT_MS = 20000
const REQUEST_TIMEOUT_MS = 60000
const LOCAL_PROBE_TIMEOUT_MS = 1500
const LOGIN_TIMEOUT_MS = 10 * 60 * 1000
const TOKEN_EXCHANGE_TIMEOUT_MS = 30 * 1000
const CHATGPT_MODELS_URL = 'https://api.openai.com/v1/models'
const OPENID_CONFIG_URL = 'https://auth.openai.com/.well-known/openid-configuration'
const OPENROUTER_REFERER = 'https://zadark.com'

const MESSAGES = {
  not_configured: 'Chưa chọn AI trên mạng. Vào cài đặt dịch để chọn.',
  invalid_key: 'API key không đúng hoặc đã bị thu hồi. Hãy nhập lại key.',
  signin_expired: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.',
  forbidden: 'Tài khoản này không được phép dùng model đó.',
  chatgpt_limit: 'Gói ChatGPT của bạn đã hết lượt dùng kiểu này. Thử lại sau, hoặc xem https://chatgpt.com/settings/usage',
  chatgpt_not_eligible: 'Gói ChatGPT hiện tại chưa dùng được kiểu đăng nhập này. Hãy dùng API key hoặc đổi gói.',
  rate_limit: 'Nhà cung cấp AI tạm từ chối vì gửi quá nhanh. Đợi một lát rồi thử lại.',
  quota: 'Tài khoản hết hạn mức hoặc hết tiền. Hãy nạp thêm hoặc xem lại gói.',
  model_not_found: 'Không tìm thấy model này. Hãy chọn model khác.',
  privacy_blocked: 'OpenRouter không có nhà cung cấp nào đáp ứng chế độ chặn huấn luyện bằng dữ liệu cho model này. Hãy chọn model khác.',
  network: 'Không kết nối được tới nhà cung cấp AI. Kiểm tra mạng.',
  timeout: 'Nhà cung cấp AI trả lời quá lâu.',
  signin_failed: 'Đăng nhập không thành công. Hãy thử lại.',
  server: 'Nhà cung cấp AI đang gặp lỗi. Thử lại sau.',
  empty: 'AI không trả về bản dịch.',
  local_server_down: 'Không thấy Ollama hoặc LM Studio đang chạy trên máy này.',
  port_in_use: 'Cổng 1455 đang bận (có thể do cửa sổ đăng nhập khác hoặc Codex CLI). Đóng nó rồi thử lại.',
  library_unavailable: 'Không nạp được thư viện AI của ZaDark. Hãy cài lại ZaDark.',
  credentials_unreadable: 'Không đọc được thông tin đã lưu. Hãy đăng nhập hoặc nhập lại key.',
  cancelled: 'Đã hủy.',
  unknown: 'AI trả về lỗi không rõ.',
  bad_url: 'Địa chỉ máy chủ không hợp lệ. Hãy nhập địa chỉ bắt đầu bằng http:// hoặc https://, không có tên đăng nhập, dấu ? hay dấu #.',
  http_not_allowed: 'Địa chỉ http:// chỉ dùng được cho máy này hoặc mạng nội bộ (ví dụ http://localhost:8080/v1 hoặc http://192.168.1.5:8080/v1). Máy chủ ở ngoài Internet phải dùng https://.',
  custom_redirect: 'Máy chủ chuyển hướng sang địa chỉ khác. ZaDark không đi theo để không gửi key của bạn sang máy chủ khác. Hãy nhập đúng địa chỉ cuối cùng.',
  model_required: 'Máy chủ này không cho xem danh sách model. Hãy nhập tên model.',
  custom_not_ai: 'Địa chỉ này trả về một trang web, không phải máy chủ AI kiểu OpenAI. Kiểm tra lại địa chỉ (thường kết thúc bằng /v1).'
}

const STATUS_CODES = { not_configured: 400, port_in_use: 409, cancelled: 499, bad_url: 400, http_not_allowed: 400, model_required: 400, custom_not_ai: 400 }
const RETRYABLE = new Set(['rate_limit', 'network', 'timeout', 'server', 'empty', 'local_server_down'])

class CloudError extends Error {
  constructor (code, detail) {
    super(MESSAGES[code] || MESSAGES.unknown)
    this.code = code
    this.statusCode = STATUS_CODES[code] || 502
    this.retryable = RETRYABLE.has(code)
    this.detail = detail ? scrub(detail) : ''
    this.localModelInstalled = undefined
  }

  // Response body for HTTP routes and stream error events. Never carries a secret.
  payload () {
    return {
      success: false,
      message: this.message,
      code: this.code,
      retryable: this.retryable,
      detail: this.detail,
      ...(this.localModelInstalled === undefined ? {} : { localModelInstalled: this.localModelInstalled })
    }
  }
}

// Remove every stored secret and anything shaped like a key before text leaves the process.
function scrub (text, extra = []) {
  let output = String(text || '')
  for (const secret of [...credentials.allSecrets(), ...extra]) {
    if (typeof secret === 'string' && secret.length >= 6) output = output.split(secret).join(REDACTED)
  }
  return output
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, `Bearer ${REDACTED}`)
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g, REDACTED)
    .replace(/\b(?:sk|xai|gsk|rk|pk)[-_][A-Za-z0-9_-]{10,}/g, REDACTED)
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, REDACTED)
    .slice(0, 400)
}

// Turn a provider or network failure into one of our codes. `context.method` picks the wording
// for sign-in expiry.
function classify (raw, context = {}) {
  const message = String(raw || '')
  const signIn = context.method === 'chatgpt' || context.method === 'openrouter-signin'
  if (/subscription_sharing_usage_limit_exceeded/i.test(message)) return 'chatgpt_limit'
  if (/subscription_sharing_user_not_eligible|subscription_sharing_unsupported/i.test(message)) return 'chatgpt_not_eligible'
  if (/data policy|data_collection|zero data retention|no endpoints found matching/i.test(message)) return 'privacy_blocked'
  // A hard "no money" answer wins. Gemini and others also say "quota" on plain per-minute limits,
  // so rate limits come next, and only then the softer quota wording.
  if (/insufficient[_ ]quota|\b402\b|insufficient (?:credits|balance|funds)|out of credits|payment required/i.test(message)) return 'quota'
  if (/RESOURCE_EXHAUSTED|\b429\b|PerMinute|rate.?limit|too many requests/i.test(message)) return 'rate_limit'
  if (/exceeded your current quota|billing/i.test(message)) return 'quota'
  // Wrong or revoked key, in every wording providers use. This comes before the "not found" check:
  // some say "API key not found" or "User not found" for a bad key.
  if (/\b401\b|unauthori[sz]ed|unauthenticated|authentication|oauth|reconnect|login fail|bad credentials|invalid[_ ]token|api[_ ]key[_ ]invalid|\b(?:invalid|incorrect|bad|wrong|missing|no|revoked|expired|disabled)[_ -]?(?:api[_ -]?)?key|api[_ -]?key (?:(?:is|was|has been) )?(?:not (?:valid|found)|invalid|incorrect|missing|required|revoked|expired|disabled)|invalid x-api-key|\bno auth|missing auth/i.test(message)) return signIn ? 'signin_expired' : 'invalid_key'
  if (/\b403\b|forbidden|permission/i.test(message)) return 'forbidden'
  if (/\b404\b|not[ _]found|no such model|does not exist|unknown model|no endpoints found/i.test(message)) return 'model_not_found'
  if (/timed? ?out|timeout|aborted due to timeout/i.test(message)) return 'timeout'
  if (/ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|EHOSTUNREACH|ETIMEDOUT|fetch failed|connection error|network|socket|getaddrinfo/i.test(message)) {
    return context.method === 'localserver' ? 'local_server_down' : 'network'
  }
  if (/\b5\d\d\b|overloaded|internal server error|unavailable|bad gateway/i.test(message)) return 'server'
  return 'unknown'
}

// A custom address that answers with a web page (a normal site, not an AI server). A 5xx page is a server
// error instead (a proxy in front of a real AI server that is down).
function isWebPage (raw) {
  return /<!doctype html|<html[\s>]/i.test(raw) && !/^[^<]*\b5\d\d\b/.test(raw)
}

function toCloudError (error, context = {}) {
  if (error instanceof CloudError) return error
  // The saved server answered with a redirect that was refused: say so, whatever the HTTP client reported.
  if (context.guard && context.guard.redirected) return new CloudError('custom_redirect')
  if (error && error.code === 'credentials_unreadable') return new CloudError('credentials_unreadable', error.message)
  const raw = error && error.message ? error.message : String(error)
  if (error && error.name === 'AbortError') return new CloudError(context.timedOut ? 'timeout' : 'cancelled', raw)
  if (context.guard && isWebPage(raw)) return new CloudError('custom_not_ai', raw)
  return new CloudError(classify(raw, context), raw)
}

function packageVersion () {
  try {
    return require('../package.json').version || ''
  } catch (error) {
    return ''
  }
}

const PROVIDER_MODULES = ['anthropic', 'google', 'openai', 'deepseek', 'openrouter', 'groq', 'xai', 'mistral', 'minimax']
let piAiPromise = null

async function importPiAi () {
  if (!NATIVE_PI_AI) {
    const bundle = piAiNode16()
    return { piAi: bundle.piAi, lazyOpenAI: bundle.lazyOpenAI, providerModule: async (id) => bundle.providers[id] }
  }
  return {
    piAi: await import('@earendil-works/pi-ai'),
    lazyOpenAI: await import('@earendil-works/pi-ai/api/openai-completions.lazy'),
    providerModule: (id) => import('@earendil-works/pi-ai/providers/' + id)
  }
}

// One shared pi-ai instance. Ambient credentials (env vars, AWS profiles) are blocked on purpose:
// ZaDark only ever uses the keys and sign-ins the user saved in its own settings.
function loadPiAi () {
  if (!piAiPromise) {
    piAiPromise = (async () => {
      const { piAi, lazyOpenAI, providerModule } = await importPiAi()
      const store = new credentials.OAuthCredentialStore()
      const version = packageVersion()
      const models = piAi.createModels({
        credentials: store,
        authContext: { env: async () => undefined, fileExists: async () => false },
        identity: {
          userAgent: { custom: version ? `ZaDark/${version}` : 'ZaDark' },
          attribution: { name: 'ZaDark', url: OPENROUTER_REFERER }
        }
      })
      for (const id of PROVIDER_MODULES) {
        const module = await providerModule(id)
        models.setProvider(module[`${id}Provider`]())
      }
      for (const [id, server] of Object.entries(cloudProvider.LOCAL_SERVERS)) {
        models.setProvider(piAi.createProvider({
          id,
          name: server.name,
          baseUrl: cloudProvider.localServerUrl(id),
          auth: { apiKey: piAi.envApiKeyAuth(`${server.name} key`, ['ZADARK_LOCAL_AI_UNUSED_KEY']) },
          models: [],
          api: lazyOpenAI.openAICompletionsApi()
        }))
      }
      models.setProvider(piAi.createProvider({
        id: 'custom',
        name: 'Custom server',
        baseUrl: 'http://127.0.0.1',
        auth: { apiKey: piAi.envApiKeyAuth('Custom server key', ['ZADARK_LOCAL_AI_UNUSED_KEY']) },
        models: [],
        api: lazyOpenAI.openAICompletionsApi()
      }))
      return { models, store }
    })().catch((error) => {
      piAiPromise = null
      throw new CloudError('library_unavailable', error && error.message)
    })
  }
  return piAiPromise
}

function baseUrlOverride (provider) {
  if (!process.env.ZADARK_CLOUD_TRANSLATE_BASE_URLS) return ''
  try {
    return String(JSON.parse(process.env.ZADARK_CLOUD_TRANSLATE_BASE_URLS)[provider] || '')
  } catch (error) {
    return ''
  }
}

function localModel (serverId, id) {
  return {
    type: 'chat',
    id,
    name: id,
    api: 'openai-completions',
    provider: serverId,
    baseUrl: cloudProvider.localServerUrl(serverId),
    reasoning: false,
    input: ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 32768,
    maxTokens: 4096,
    compat: { supportsDeveloperRole: false, supportsReasoningEffort: false, supportsUsageInStreaming: true }
  }
}

// Any OpenAI-compatible server the user typed in. The key goes only to `baseUrl` (see customFetch).
const NO_KEY = 'not-needed'
function customModel (baseUrl, id) {
  return {
    type: 'chat',
    id,
    name: id,
    api: 'openai-completions',
    provider: 'custom',
    baseUrl,
    reasoning: false,
    input: ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 32768,
    maxTokens: 4096,
    compat: { supportsDeveloperRole: false, supportsReasoningEffort: false, supportsUsageInStreaming: false, supportsStore: false, maxTokensField: 'max_tokens' }
  }
}

// The only fetch a custom server's key ever travels through. It refuses any address outside the
// saved base URL and never follows a redirect, so a server cannot bounce the key to another host.
// `guard.redirected` tells the caller that a redirect was the reason for a failure.
function customFetch (baseUrl) {
  const guard = { redirected: false }
  guard.fetch = async (input, init = {}) => {
    const target = typeof input === 'string' ? input : (input && input.url) || String(input)
    if (target !== baseUrl && !target.startsWith(`${baseUrl}/`)) throw new Error('Request outside the saved server address was blocked')
    const response = await webFetch(input, { ...init, redirect: 'manual' })
    if (response.status >= 300 && response.status < 400) {
      guard.redirected = true
      try { await response.body.cancel() } catch (error) {}
      throw new Error(`Server answered with a redirect (${response.status}); not followed`)
    }
    return response
  }
  return guard
}

// OpenRouter serves every model through chat completions, which is where the data policy is set.
function openRouterModel (base, id) {
  const model = base || {
    type: 'chat',
    id,
    name: id,
    provider: 'openrouter',
    reasoning: false,
    input: ['text'],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 16384
  }
  return {
    ...model,
    api: 'openai-completions',
    baseUrl: baseUrlOverride('openrouter') || 'https://openrouter.ai/api/v1',
    compat: { thinkingFormat: 'openrouter', supportsStrictMode: true }
  }
}

function withBaseUrl (model, provider) {
  const override = baseUrlOverride(provider)
  return override ? { ...model, baseUrl: override } : model
}

function missingCredentialError (choice) {
  if (choice.method === 'chatgpt' || choice.method === 'openrouter-signin') return new CloudError('signin_expired')
  if (choice.method === 'apikey') return new CloudError('invalid_key')
  return new CloudError('not_configured')
}

// Everything pi-ai needs for one request of the saved choice.
async function prepare (choice, settings = {}) {
  if (!choice || !choice.method) throw new CloudError('not_configured')
  const { models } = await loadPiAi()
  const { method, provider } = choice
  let model = choice.model
  const options = {}
  let payloadHook

  if (method === 'apikey' && provider === 'custom') {
    options.apiKey = credentials.getApiKey('custom') || NO_KEY
  } else if (method === 'apikey') {
    const key = credentials.getApiKey(provider)
    if (!key) throw missingCredentialError(choice)
    options.apiKey = key
  } else if (method === 'chatgpt' || method === 'openrouter-signin') {
    if (!credentials.oauthInfo(provider)) throw missingCredentialError(choice)
  } else if (method === 'localserver') {
    options.apiKey = 'local'
  } else {
    throw new CloudError('not_configured')
  }

  let resolved
  let guard
  if (method === 'apikey' && provider === 'custom') {
    const baseUrl = cloudProvider.customBaseUrl()
    if (!baseUrl) throw new CloudError('not_configured')
    if (!model) throw new CloudError('model_required')
    resolved = customModel(baseUrl, model)
    guard = customFetch(baseUrl)
    options.fetch = guard.fetch
  } else if (method === 'localserver') {
    if (!model) throw new CloudError('not_configured')
    resolved = localModel(provider, model)
  } else if (provider === 'openrouter') {
    resolved = openRouterModel(models.getModel('openrouter', model), model)
    payloadHook = (params) => ({
      ...params,
      provider: {
        ...(params.provider || {}),
        data_collection: 'deny',
        ...(settings.openrouterZdr ? { zdr: true } : {})
      }
    })
  } else {
    if (method === 'chatgpt' && !model) {
      model = await chatgptDefaultModel()
      cloudProvider.saveSelection({ method, provider, model })
    }
    const catalog = models.getModel(provider, model)
    if (catalog) {
      resolved = withBaseUrl(catalog, provider)
    } else if (method === 'chatgpt') {
      // A ChatGPT plan may offer models newer than the built-in catalog: reuse a Responses template.
      const template = models.getModels('openai').find((entry) => entry.api === 'openai-responses')
      resolved = withBaseUrl({ ...template, id: model, name: model }, provider)
    } else {
      throw new CloudError('model_not_found', `unknown model ${model}`)
    }
  }
  return { models, model: resolved, options, payloadHook, guard }
}

function textOf (message) {
  return message.content.filter((part) => part.type === 'text').map((part) => part.text).join('')
}

// One chat request. `onDelta(text)` receives streamed text. Resolves with { text, usage }.
async function chat (choice, { system, user, maxTokens = 512, temperature = 0, signal, onDelta, openrouterZdr = false, timeoutMs = REQUEST_TIMEOUT_MS }) {
  const context = { method: choice && choice.method }
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, timeoutMs)
  const onAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    const prepared = await prepare(choice, { openrouterZdr })
    const { models, model, options, payloadHook } = prepared
    context.guard = prepared.guard
    const stream = models.streamSimple(
      model,
      { systemPrompt: system, messages: [{ role: 'user', content: user, timestamp: Date.now() }] },
      { ...options, signal: controller.signal, maxTokens, temperature, onPayload: payloadHook }
    )
    // If the caller's onDelta throws (for example a closed connection), stop the request instead of
    // letting it run on and bill for text nobody reads.
    let callbackError = null
    for await (const event of stream) {
      if (event.type === 'text_delta' && onDelta) {
        try {
          onDelta(event.delta)
        } catch (error) {
          callbackError = error
          controller.abort()
          break
        }
      }
    }
    if (callbackError) throw callbackError
    const message = await stream.result()
    if (message.stopReason === 'error' || message.stopReason === 'aborted') {
      if (controller.signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' })
      throw new Error(message.errorMessage || 'Unknown provider error')
    }
    const text = textOf(message).trim()
    if (!text) throw new CloudError('empty')
    return { text, usage: message.usage || null, model: model.id }
  } catch (error) {
    throw toCloudError(error, { ...context, timedOut })
  } finally {
    clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', onAbort)
  }
}

// ---- Models ---------------------------------------------------------------------------------

async function fetchJson (url, { headers = {}, timeoutMs = 8000, method = 'GET', body, signal } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true })
  try {
    const response = await webFetch(url, { method, headers, body, signal: controller.signal })
    const text = await response.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch (error) {}
    return { ok: response.ok, status: response.status, json, text }
  } finally {
    clearTimeout(timer)
  }
}

function catalogModels (models, provider, all) {
  if (provider === 'openrouter' || all) {
    return models.getModels(provider === 'openrouter' ? 'openrouter' : provider)
  }
  return []
}

function describeModel (entry, curated, provider) {
  const cost = entry && entry.cost ? { inputPerMillion: entry.cost.input, outputPerMillion: entry.cost.output } : null
  return {
    id: curated ? curated.id : entry.id,
    name: (entry && entry.name) || curated.id,
    default: !!(curated && curated.default),
    recommended: cloudProvider.recommendedOf(curated),
    free: !!(curated && curated.free),
    note: (curated && curated.note) || '',
    cost,
    quality: cloudProvider.qualityFor(provider, curated ? curated.id : entry.id)
  }
}

async function chatgptAccessHeaders (models) {
  const resolved = await models.getAuth('openai')
  if (!resolved) throw new CloudError('signin_expired')
  const auth = resolved.auth || {}
  const headers = { ...(auth.headers || {}) }
  if (auth.apiKey && !headers.Authorization && !headers.authorization) headers.Authorization = `Bearer ${auth.apiKey}`
  return headers
}

// The models this ChatGPT account can use, from OpenAI. Falls back to the built-in OpenAI list.
async function chatgptModels () {
  const { models } = await loadPiAi()
  try {
    const headers = await chatgptAccessHeaders(models)
    const result = await fetchJson(baseUrlOverride('openai-models') || CHATGPT_MODELS_URL, { headers })
    const list = result.ok && result.json ? result.json.models || result.json.data : null
    if (Array.isArray(list) && list.length) {
      return list
        .filter((entry) => !entry.visibility || entry.visibility === 'list')
        .map((entry) => ({ id: entry.slug || entry.id, name: entry.display_name || entry.slug || entry.id }))
        .filter((entry) => entry.id)
    }
  } catch (error) {
    if (error instanceof CloudError && error.code === 'signin_expired') throw error
  }
  return models.getModels('openai').map((entry) => ({ id: entry.id, name: entry.name }))
}

async function chatgptDefaultModel () {
  const list = await chatgptModels()
  const ids = list.map((entry) => entry.id)
  const preferred = cloudProvider.CHATGPT_PREFERRED_MODELS.find((id) => ids.includes(id))
  const chosen = preferred || ids[0]
  if (!chosen) throw new CloudError('model_not_found')
  return chosen
}

async function listModels (method, provider, { all = false } = {}) {
  cloudProvider.providerFor(method, provider)
  const { models } = await loadPiAi()
  if (method === 'chatgpt') {
    const list = await chatgptModels()
    const preferred = cloudProvider.CHATGPT_PREFERRED_MODELS.find((id) => list.some((entry) => entry.id === id)) || (list[0] && list[0].id)
    return list.map((entry) => ({
      id: entry.id,
      name: entry.name,
      default: entry.id === preferred,
      recommended: entry.id === preferred ? 'default' : entry.id === cloudProvider.CHATGPT_BEST_MODEL ? 'best' : '',
      free: false,
      note: ((cloudProvider.curatedModels('openai').find((curated) => curated.id === entry.id)) || {}).note || '',
      cost: null,
      quality: cloudProvider.qualityFor('openai', entry.id)
    }))
  }
  if (method === 'localserver') {
    const probe = await probeLocalServer(provider)
    return probe.models.map((id, index) => ({ id, name: id, default: index === 0, free: true, note: '', cost: null, quality: { rating: null } }))
  }
  if (method === 'apikey' && provider === 'custom') return customModelList()
  const key = method === 'openrouter-signin' ? 'openrouter' : provider
  const curated = cloudProvider.curatedModels(key)
  if (!all) {
    return curated.map((entry) => describeModel(models.getModel(key, entry.id), entry, key))
  }
  const curatedIds = new Set(curated.map((entry) => entry.id))
  return [
    ...curated.map((entry) => describeModel(models.getModel(key, entry.id), entry, key)),
    ...catalogModels(models, key, true).filter((entry) => !curatedIds.has(entry.id)).map((entry) => describeModel(entry, null, key))
  ]
}

// ---- Local AI servers (Ollama, LM Studio) ---------------------------------------------------

// Ollama lists its hosted "cloud" models next to local ones; they run on Ollama's servers, not on this computer.
const isHostedLocalModel = (name) => /[:-]cloud$/i.test(name)

async function probeLocalServer (id) {
  const server = cloudProvider.LOCAL_SERVERS[id]
  const baseUrl = cloudProvider.localServerUrl(id)
  const result = { id, name: server.name, baseUrl, installUrl: server.installUrl, running: false, models: [] }
  try {
    const response = await fetchJson(`${baseUrl}/models`, { timeoutMs: LOCAL_PROBE_TIMEOUT_MS })
    if (response.ok && response.json && Array.isArray(response.json.data)) {
      result.running = true
      result.models = response.json.data.map((entry) => entry.id)
        .filter((name) => typeof name === 'string' && !/embed/i.test(name) && !isHostedLocalModel(name))
    }
  } catch (error) {}
  return result
}

async function probeLocalServers () {
  return Promise.all(Object.keys(cloudProvider.LOCAL_SERVERS).map(probeLocalServer))
}

// ---- API keys -------------------------------------------------------------------------------

// One tiny request with the provider's default model. Only an authentication failure rejects the key:
// a full quota or a busy server says nothing about whether the key is valid.
async function checkApiKey (provider, key) {
  const model = cloudProvider.defaultModel('apikey', provider)
  const started = Date.now()
  const { models } = await loadPiAi()
  const base = models.getModel(provider, model)
  if (!base) return { ok: false, code: 'model_not_found', message: MESSAGES.model_not_found, rejected: false }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), KEY_CHECK_TIMEOUT_MS)
  try {
    const resolved = provider === 'openrouter' ? openRouterModel(base, model) : withBaseUrl(base, provider)
    const stream = models.streamSimple(
      resolved,
      { systemPrompt: 'Reply with the single word OK.', messages: [{ role: 'user', content: 'ping', timestamp: Date.now() }] },
      {
        apiKey: key,
        signal: controller.signal,
        maxTokens: 16,
        temperature: 0,
        onPayload: provider === 'openrouter' ? (params) => ({ ...params, provider: { ...(params.provider || {}), data_collection: 'deny' } }) : undefined
      }
    )
    for await (const event of stream) if (event.type === 'done' || event.type === 'error') break
    const message = await stream.result()
    if (message.stopReason !== 'error' && message.stopReason !== 'aborted') {
      return { ok: true, ms: Date.now() - started }
    }
    if (controller.signal.aborted) throw Object.assign(new Error('timeout'), { name: 'AbortError' })
    throw new Error(message.errorMessage || 'Unknown provider error')
  } catch (error) {
    const code = error && error.name === 'AbortError' ? 'timeout' : classify(error && error.message, { method: 'apikey' })
    const rejected = code === 'invalid_key'
    return { ok: false, code, message: MESSAGES[code] || MESSAGES.unknown, rejected, detail: scrub(error && error.message, [key]) }
  } finally {
    clearTimeout(timer)
  }
}

// ---- Custom OpenAI-compatible server --------------------------------------------------------

// GET <baseUrl><path> with the key, through customFetch (no redirects, only that address).
async function customRequest (baseUrl, path, key) {
  const guard = customFetch(baseUrl)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), KEY_CHECK_TIMEOUT_MS)
  try {
    const response = await guard.fetch(`${baseUrl}${path}`, { headers: key ? { Authorization: `Bearer ${key}` } : {}, signal: controller.signal })
    const text = await response.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch (error) {}
    return { status: response.status, ok: response.ok, json }
  } catch (error) {
    if (guard.redirected) return { redirected: true }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

// What the server's /models says: { state: 'ok', models } when it lists models, 'unsupported' when it
// has no usable /models, 'rejected' (401/403), 'redirect', 'server' (5xx), or 'timeout' / 'down'.
async function fetchCustomModels (baseUrl, key) {
  let response
  try {
    response = await customRequest(baseUrl, '/models', key)
  } catch (error) {
    return { state: error && error.name === 'AbortError' ? 'timeout' : 'down', error }
  }
  if (response.redirected) return { state: 'redirect' }
  if (response.status === 401 || response.status === 403) return { state: 'rejected' }
  if (response.status >= 500) return { state: 'server' }
  const body = response.json
  const list = body && (Array.isArray(body.data) ? body.data : (Array.isArray(body.models) ? body.models : null))
  if (response.ok && list) {
    const ids = list.map((entry) => (typeof entry === 'string' ? entry : entry && (entry.id || entry.name)))
      .filter((name) => typeof name === 'string' && name && name.length <= 200 && !/embed/i.test(name))
    return { state: 'ok', models: [...new Set(ids)] }
  }
  return { state: 'unsupported' }
}

// One 1-token chat request to the server: used when it has no /models.
async function customChatTest (baseUrl, key, model) {
  const { models } = await loadPiAi()
  const guard = customFetch(baseUrl)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), KEY_CHECK_TIMEOUT_MS)
  try {
    const stream = models.streamSimple(
      customModel(baseUrl, model),
      { systemPrompt: 'Reply with the single word OK.', messages: [{ role: 'user', content: 'ping', timestamp: Date.now() }] },
      { apiKey: key || NO_KEY, fetch: guard.fetch, signal: controller.signal, maxTokens: 1, temperature: 0 }
    )
    for await (const event of stream) if (event.type === 'done' || event.type === 'error') break
    const message = await stream.result()
    if (message.stopReason !== 'error' && message.stopReason !== 'aborted') return null
    if (controller.signal.aborted) throw Object.assign(new Error('timeout'), { name: 'AbortError' })
    throw new Error(message.errorMessage || 'Unknown provider error')
  } catch (error) {
    if (guard.redirected) return 'custom_redirect'
    if (error && error.name !== 'AbortError' && isWebPage(String(error.message))) return 'custom_not_ai'
    return error && error.name === 'AbortError' ? 'timeout' : classify(error && error.message, { method: 'apikey' })
  } finally {
    clearTimeout(timer)
  }
}

// The "Kiểm tra" button for a custom server. List /models if the server has it, else one tiny chat
// call with the typed model. Returns the same shape as checkApiKey, plus `via` and `models`.
async function checkCustomServer (baseUrl, key, model) {
  const started = Date.now()
  // A wrong key and an address that is not an AI server are not saved.
  const fail = (code, extra = {}) => ({ ok: false, code, message: MESSAGES[code] || MESSAGES.unknown, rejected: code === 'invalid_key' || code === 'custom_not_ai', models: [], ...extra })
  const listed = await fetchCustomModels(baseUrl, key)
  if (listed.state === 'ok') return { ok: true, via: 'models', ms: Date.now() - started, models: listed.models }
  if (listed.state === 'rejected') return fail('invalid_key')
  if (listed.state === 'redirect') return fail('custom_redirect')
  if (listed.state === 'server') return fail('server')
  if (listed.state === 'timeout') return fail('timeout')
  if (listed.state === 'down') {
    const code = classify(listed.error && listed.error.message, { method: 'apikey' })
    return fail(code === 'unknown' ? 'network' : code, { detail: scrub(listed.error && listed.error.message, key ? [key] : []) })
  }
  if (!model) return fail('model_required')
  const code = await customChatTest(baseUrl, key, model)
  if (!code) return { ok: true, via: 'chat', ms: Date.now() - started, models: [] }
  return fail(code)
}

// Models to offer for the saved custom server: its own list when it has one, else just the saved name.
async function customModelList () {
  const baseUrl = cloudProvider.customBaseUrl()
  if (!baseUrl) throw new CloudError('not_configured')
  const remembered = cloudProvider.modelFor(cloudProvider.readConfig(), 'apikey', 'custom')
  const listed = await fetchCustomModels(baseUrl, credentials.getApiKey('custom') || '')
  if (listed.state === 'rejected') throw new CloudError('invalid_key')
  if (listed.state === 'redirect') throw new CloudError('custom_redirect')
  const ids = listed.state === 'ok' ? [...listed.models] : []
  if (remembered && !ids.includes(remembered)) ids.unshift(remembered)
  return ids.map((id) => ({ id, name: id, default: id === remembered, free: false, note: '', cost: null, quality: cloudProvider.qualityFor('custom', id) }))
}

// ---- Sign-in --------------------------------------------------------------------------------

const logins = new Map()

function publicLogin (login) {
  return {
    loginId: login.id,
    method: login.method,
    status: login.status,
    authUrl: login.authUrl || null,
    error: login.error || null,
    canPaste: login.status === 'waiting' && !!login.pasteWaiting
  }
}

function pruneLogins () {
  for (const [id, login] of logins) {
    if (login.status !== 'waiting' && Date.now() - login.finishedAt > 10 * 60 * 1000) logins.delete(id)
  }
}

function cancelLoginsFor (method) {
  for (const login of logins.values()) {
    if (login.method === method && login.status === 'waiting') {
      login.status = 'cancelled'
      login.finishedAt = Date.now()
      login.controller.abort()
    }
  }
}

// Starts the browser sign-in and resolves once the sign-in page address is known.
async function startSignin (method, { onSignedIn } = {}) {
  if (method !== 'chatgpt' && method !== 'openrouter-signin') throw cloudProvider.validationError('Unknown sign-in method')
  pruneLogins()
  cancelLoginsFor(method)
  const provider = cloudProvider.METHODS[method].provider
  const { models } = await loadPiAi()
  const controller = new AbortController()
  const login = {
    id: require('crypto').randomUUID(),
    method,
    status: 'waiting',
    authUrl: '',
    error: null,
    controller,
    pasteResolve: null,
    pasteWaiting: false,
    finishedAt: 0
  }
  logins.set(login.id, login)
  // Whole sign-in cap, and a short cap once the browser has answered and the code is being exchanged.
  const timeout = setTimeout(() => { login.timedOut = true; controller.abort() }, LOGIN_TIMEOUT_MS)
  let exchangeTimer = null

  let urlReady
  const urlPromise = new Promise((resolve) => { urlReady = resolve })
  const interaction = {
    signal: controller.signal,
    prompt: (prompt) => {
      if (prompt.type !== 'manual_code') return Promise.reject(new Error('Unsupported sign-in step'))
      return new Promise((resolve, reject) => {
        login.pasteResolve = resolve
        login.pasteWaiting = true
        const fail = () => reject(new Error('Sign-in cancelled'))
        controller.signal.addEventListener('abort', fail, { once: true })
        if (prompt.signal) prompt.signal.addEventListener('abort', fail, { once: true })
      })
    },
    notify: (event) => {
      if (event.type === 'auth_url') {
        login.authUrl = event.url
        urlReady(event.url)
      } else if (event.type === 'progress' && /exchang/i.test(String(event.message || '')) && !exchangeTimer) {
        exchangeTimer = setTimeout(() => { login.timedOut = true; controller.abort() }, TOKEN_EXCHANGE_TIMEOUT_MS)
      }
    }
  }

  // The sign-in never blocks on pi-ai's token requests: cancel or a timeout settles it at once.
  const cancelled = new Promise((resolve, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error('Sign-in cancelled')), { once: true })
  })
  cancelled.catch(() => {})
  const attempt = models.login(provider, 'oauth', interaction, { getDeviceId: credentials.getDeviceId, agentName: 'ZaDark' })
  attempt.then(() => {
    // A sign-in that finished after cancel or timeout must not leave credentials behind.
    if (login.status !== 'waiting' && login.status !== 'done') signOut(method).catch(() => {})
  }, () => {})
  const done = Promise.race([attempt, cancelled])
    .then(async () => {
      if (login.status !== 'waiting') return
      login.status = 'done'
      if (onSignedIn) await onSignedIn(method)
    })
    .catch((error) => {
      if (login.status === 'waiting') {
        login.status = 'error'
        login.error = login.timedOut
          ? { code: 'timeout', message: MESSAGES.timeout, detail: '' }
          : signinFailure(error)
      }
    })
    .finally(() => {
      clearTimeout(timeout)
      clearTimeout(exchangeTimer)
      login.pasteWaiting = false
      login.finishedAt = Date.now()
    })

  await Promise.race([urlPromise, done])
  if (login.status === 'error') {
    logins.delete(login.id)
    throw new CloudError(login.error.code, login.error.detail)
  }
  return publicLogin(login)
}

function signinFailure (error) {
  const raw = (error && error.message) || ''
  if (/port \d+ is in use|EADDRINUSE/i.test(raw)) return { code: 'port_in_use', message: MESSAGES.port_in_use, detail: scrub(raw) }
  if (/cancel|abort/i.test(raw)) return { code: 'cancelled', message: MESSAGES.cancelled, detail: '' }
  return { code: 'signin_failed', message: 'Đăng nhập không thành công. Hãy thử lại.', detail: scrub(raw) }
}

function signinStatus (loginId) {
  const login = logins.get(loginId)
  if (!login) throw Object.assign(new Error('Unknown sign-in'), { statusCode: 404 })
  return publicLogin(login)
}

// Fallback when the browser cannot reach this computer: the user pastes the address it ended on.
function signinPaste (loginId, text) {
  const login = logins.get(loginId)
  if (!login) throw Object.assign(new Error('Unknown sign-in'), { statusCode: 404 })
  if (login.status !== 'waiting' || !login.pasteResolve) throw cloudProvider.validationError('This sign-in is not waiting for a pasted address')
  const value = String(text || '').trim()
  if (!value || value.length > 4000) throw cloudProvider.validationError('Missing address')
  login.pasteResolve(value)
  login.pasteResolve = null
  login.pasteWaiting = false
  return publicLogin(login)
}

function signinCancel (loginId) {
  const login = logins.get(loginId)
  if (!login) throw Object.assign(new Error('Unknown sign-in'), { statusCode: 404 })
  if (login.status === 'waiting') {
    login.status = 'cancelled'
    login.finishedAt = Date.now()
    login.controller.abort()
  }
  return publicLogin(login)
}

// Best-effort revoke of ChatGPT's refresh token, then delete everything stored. `revoked` is
// true/false when OpenAI answered, null when it could not be asked.
async function revokeChatgpt (credential) {
  if (!credential || !credential.refresh || !credential.clientId) return null
  try {
    const config = await fetchJson(baseUrlOverride('openid-config') || OPENID_CONFIG_URL, { timeoutMs: 5000 })
    const endpoint = config.json && config.json.revocation_endpoint
    if (!endpoint) return null
    const result = await fetchJson(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: credential.refresh, token_type_hint: 'refresh_token', client_id: credential.clientId }).toString(),
      timeoutMs: 8000
    })
    return result.ok
  } catch (error) {
    return null
  }
}

async function signOut (method) {
  if (method !== 'chatgpt' && method !== 'openrouter-signin') throw cloudProvider.validationError('Unknown sign-in method')
  cancelLoginsFor(method)
  const provider = cloudProvider.METHODS[method].provider
  let revoked = null
  if (method === 'chatgpt') {
    let credential
    try { credential = credentials.readOAuth(provider) } catch (error) {}
    revoked = await revokeChatgpt(credential)
  }
  const { store } = await loadPiAi()
  await store.delete(provider)
  return { revoked }
}

module.exports = {
  CloudError,
  MESSAGES,
  chat,
  checkApiKey,
  checkCustomServer,
  classify,
  listModels,
  loadPiAi,
  isHostedLocalModel,
  probeLocalServer,
  probeLocalServers,
  scrub,
  signOut,
  signinCancel,
  signinPaste,
  signinStatus,
  startSignin,
  toCloudError
}
