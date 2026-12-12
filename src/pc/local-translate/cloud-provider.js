// Cloud AI choices: which AI ZaDark can reach, the saved selection, privacy cards and quality labels.
// Secrets live in cloud-credentials.js, never here.
const fs = require('fs')
const os = require('os')
const path = require('path')
const credentials = require('./cloud-credentials')

const PRIVACY_PATH = path.join(__dirname, 'cloud-privacy.json')
const RATINGS_PATH = path.join(__dirname, 'model-ratings.json')
const COMPARISON_PATH = path.join(__dirname, 'model-comparison.json')

// How the user reaches an AI. `provider` is fixed for the two sign-ins.
const METHODS = {
  chatgpt: { provider: 'openai', name: 'Đăng nhập ChatGPT' },
  'openrouter-signin': { provider: 'openrouter', name: 'Đăng nhập OpenRouter' },
  apikey: { provider: null, name: 'API key' },
  localserver: { provider: null, name: 'AI chạy trên máy bạn (Ollama, LM Studio)' }
}

// API-key providers. `id` is the pi-ai provider id. `default` ("Khuyên dùng") and `best` ("Tốt nhất") sit only on
// models we tested (owner: tested-defaults-only); a provider with none has no tag and defaultModel() falls back to
// its first model. The same model on another route counts as tested (owner: same-model-any-route, see `sameAs` in
// model-ratings.json). `note` is the honest one-line label from docs/translate-quality.md; a model with no test
// says "Chưa kiểm chứng tiếng Việt" (owner Q33, Q34).
const UNVERIFIED = 'Chưa kiểm chứng tiếng Việt.'
const API_KEY_PROVIDERS = {
  anthropic: {
    name: 'Claude',
    company: 'Anthropic',
    keyUrl: 'https://platform.claude.com/settings/keys',
    keyHint: 'sk-ant-...',
    models: [
      { id: 'claude-sonnet-5-5', default: true, note: 'Rất tốt, khoảng 2 giây, đắt hơn Haiku. Đôi lúc nhầm xưng hô khi sếp nhắn nhân viên.' },
      { id: 'claude-haiku-5-5', note: 'Anh→Việt khá. Việt→Anh đôi lúc không dịch hoặc dịch nhầm dòng ngữ cảnh.' },
      { id: 'claude-haiku-4-5', note: 'Nhanh, ngang bản 12B trên máy. Hay đảo vai anh/em.' },
      { id: 'claude-sonnet-5', note: UNVERIFIED },
      { id: 'claude-sonnet-4-6', note: UNVERIFIED }
    ]
  },
  google: {
    name: 'Gemini',
    company: 'Google',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyHint: 'AIza...',
    models: [
      { id: 'gemini-3.8-flash', note: UNVERIFIED },
      { id: 'gemini-3.5-flash', note: UNVERIFIED },
      { id: 'gemini-3.5-flash-lite', note: UNVERIFIED },
      { id: 'gemini-3.1-flash-lite', note: UNVERIFIED }
    ]
  },
  openai: {
    name: 'OpenAI',
    company: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-...',
    models: [
      { id: 'gpt-6-luna', default: true, note: 'Rất tốt, nhanh hơn Astra (khoảng 2 giây), rất rẻ. Đôi lúc dịch quá trang trọng (tôi/bạn). Tin nhắn gửi lên OpenAI.' },
      { id: 'gpt-6.3-astra', best: true, note: 'Tốt nhất trong bài thử: hiểu xưng hô và giọng điệu cả hai chiều, khoảng 3 giây. Đắt gấp khoảng 80 lần Luna. Tin nhắn gửi lên OpenAI.' },
      { id: 'gpt-5.6-luna', note: 'Tốt, khoảng 2 giây. Có bản GPT-6 mới hơn.' },
      { id: 'gpt-4.1-mini', note: UNVERIFIED },
      { id: 'gpt-4.1', note: UNVERIFIED }
    ]
  },
  deepseek: {
    name: 'DeepSeek',
    company: 'DeepSeek',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    keyHint: 'sk-...',
    models: [
      { id: 'deepseek-flash', default: true, note: 'Rất tốt, nhanh (khoảng 1,5 giây), rẻ. Dữ liệu có thể bị dùng để huấn luyện.' },
      { id: 'deepseek-v4-pro', note: `${UNVERIFIED} Dữ liệu có thể bị dùng để huấn luyện.` }
    ]
  },
  openrouter: {
    name: 'OpenRouter',
    company: 'OpenRouter',
    keyUrl: 'https://openrouter.ai/settings/keys',
    keyHint: 'sk-or-...',
    models: [
      { id: 'openai/gpt-6-luna', default: true, note: 'Rất tốt, nhanh (khoảng 2 giây), rất rẻ. Đôi lúc dịch quá trang trọng (tôi/bạn).' },
      { id: 'openai/gpt-6.3-astra', best: true, note: 'Tốt nhất trong bài thử: hiểu xưng hô và giọng điệu cả hai chiều, khoảng 3 giây. Đắt gấp khoảng 80 lần GPT-6 Luna.' },
      { id: 'google/gemini-3.8-flash', note: UNVERIFIED },
      { id: 'anthropic/claude-sonnet-5.5', note: 'Rất tốt, khoảng 2 giây, đắt hơn Haiku. Đôi lúc nhầm xưng hô khi sếp nhắn nhân viên.' },
      { id: 'deepseek/deepseek-v4-flash', note: UNVERIFIED },
      { id: 'google/gemma-4-31b-it:free', free: true, note: `${UNVERIFIED} Miễn phí (có giới hạn lượt dùng); có thể không dùng được khi ZaDark chặn nhà cung cấp huấn luyện bằng dữ liệu.` }
    ]
  },
  groq: {
    name: 'Groq',
    company: 'Groq',
    keyUrl: 'https://console.groq.com/keys',
    keyHint: 'gsk_...',
    models: [
      { id: 'openai/gpt-oss-120b', note: UNVERIFIED },
      { id: 'openai/gpt-oss-20b', note: UNVERIFIED }
    ]
  },
  xai: {
    name: 'xAI (Grok)',
    company: 'xAI',
    keyUrl: 'https://console.x.ai/team/default/api-keys',
    keyHint: 'xai-...',
    models: [
      { id: 'grok-4.7', default: true, note: 'Rất tốt, khoảng 3 giây.' },
      { id: 'grok-4.5', note: UNVERIFIED },
      { id: 'grok-4.3', note: UNVERIFIED }
    ]
  },
  mistral: {
    name: 'Mistral',
    company: 'Mistral AI',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyHint: '',
    models: [
      { id: 'mistral-large-4', default: true, note: 'Tốt (4,3/5), nói chuyện bạn bè tự nhiên. Chậm nhất trong các AI đám mây (khoảng 5 giây). Hay hiểu "mai khỏi họp" thành "họp bị hủy".' },
      { id: 'mistral-small-latest', note: UNVERIFIED },
      { id: 'mistral-medium-latest', note: UNVERIFIED }
    ]
  },
  minimax: {
    name: 'MiniMax',
    company: 'MiniMax',
    keyUrl: 'https://platform.minimax.io/console/keys',
    keyHint: '',
    models: [
      { id: 'MiniMax-M3.1-Flash', note: UNVERIFIED },
      { id: 'MiniMax-M3', note: UNVERIFIED }
    ]
  },
  // Any OpenAI-compatible server the user types in (owner Q44). No curated models: the list comes from the
  // server's /models, or is just the name the user typed. The address is saved in cloud-provider.json (`custom`),
  // the optional key in the credentials file under `custom`.
  custom: {
    custom: true,
    name: 'Máy chủ tự chọn',
    company: 'Tùy bạn',
    keyUrl: '',
    keyHint: '(nếu máy chủ cần)',
    baseUrlHint: 'http://localhost:8080/v1',
    models: []
  }
}

// ChatGPT's own model list comes from OpenAI per account; these are only tie-break preferences. The default is the
// strong model that is light on the plan's limit (GPT-6 Luna); the best one regardless of cost (GPT-6.3 Astra) is the
// second recommended choice (owner rule model-defaults-rule).
const CHATGPT_PREFERRED_MODELS = ['gpt-6-luna', 'gpt-5.6-luna', 'gpt-6.3-astra', 'gpt-5.4-mini', 'gpt-5-mini', 'gpt-5.4-nano']
const CHATGPT_BEST_MODEL = 'gpt-6.3-astra'

// 'default' = "Khuyên dùng" (selected first), 'best' = "Tốt nhất" (top score whatever it costs), '' = neither.
function recommendedOf (curated) {
  if (!curated) return ''
  return curated.default ? 'default' : curated.best ? 'best' : ''
}

// Servers on this computer. Loopback only, fixed ports. The env override is for tests.
const LOCAL_SERVERS = {
  ollama: {
    name: 'Ollama',
    envUrl: 'ZADARK_OLLAMA_URL',
    baseUrl: 'http://localhost:11434/v1',
    installUrl: 'https://ollama.com/download'
  },
  lmstudio: {
    name: 'LM Studio',
    envUrl: 'ZADARK_LMSTUDIO_URL',
    baseUrl: 'http://localhost:1234/v1',
    installUrl: 'https://lmstudio.ai/download'
  }
}

function localServerUrl (id) {
  const server = LOCAL_SERVERS[id]
  return String(process.env[server.envUrl] || server.baseUrl).replace(/\/+$/, '')
}

// ---- Custom server address ------------------------------------------------------------------

// Addresses where plain http is acceptable: this computer and private networks (home or office LAN,
// link-local, Tailscale's 100.64/10). Everything else must use https, or the key and the messages
// would cross the internet in clear text.
function isLanHost (hostname) {
  const host = String(hostname).replace(/^\[|\]$/g, '').toLowerCase()
  if (host === 'localhost') return true
  if (host.includes(':')) return host === '::1' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!parts) return false
  const first = Number(parts[1])
  const second = Number(parts[2])
  return first === 127 || first === 10 || (first === 192 && second === 168) || (first === 172 && second >= 16 && second <= 31) ||
    (first === 169 && second === 254) || (first === 100 && second >= 64 && second <= 127)
}

// { ok: true, url } with the address cleaned up (no trailing slash), or { ok: false, code }.
// Codes: bad_url (not an http/https address, or it carries a login, query or fragment) and
// http_not_allowed (plain http to a server that is not on this computer or a private network).
function checkCustomUrl (input) {
  const text = typeof input === 'string' ? input.trim() : ''
  if (!text || text.length > 300) return { ok: false, code: 'bad_url' }
  let url
  try {
    url = new URL(text)
  } catch (error) {
    return { ok: false, code: 'bad_url' }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, code: 'bad_url' }
  if (!url.hostname || url.username || url.password || url.search || url.hash) return { ok: false, code: 'bad_url' }
  if (url.protocol === 'http:' && !isLanHost(url.hostname)) return { ok: false, code: 'http_not_allowed' }
  return { ok: true, url: url.origin + url.pathname.replace(/\/+$/, '') }
}

function customBaseUrl () {
  return readConfig().custom.baseUrl
}

// Saving a different address forgets the model and the choice that belonged to the old one.
function saveCustomBaseUrl (url) {
  const config = readConfig()
  if (config.custom.baseUrl !== url) {
    delete config.models[choiceKey('apikey', 'custom')]
    if (config.active && config.active.method === 'apikey' && config.active.provider === 'custom') config.active = null
  }
  config.custom = { baseUrl: url }
  writeConfig(config)
}

function clearCustomSettings () {
  const config = readConfig()
  delete config.models[choiceKey('apikey', 'custom')]
  if (config.active && config.active.method === 'apikey' && config.active.provider === 'custom') config.active = null
  config.custom = { baseUrl: '' }
  writeConfig(config)
}

function validationError (message) {
  const error = new Error(message)
  error.statusCode = 400
  error.code = 'bad_request'
  return error
}

function configPath () {
  return process.env.ZADARK_CLOUD_TRANSLATE_CONFIG || path.join(credentials.dataDir(), 'cloud-provider.json')
}

function readJson (file, fallback) {
  if (!fs.existsSync(file)) return fallback
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    return fallback
  }
}

function writePrivateJson (file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(value, null, 2), { mode: 0o600 })
  if (os.platform() !== 'win32') fs.chmodSync(file, 0o600)
}

// Releases up to 26.5 saved one provider + one encrypted key in this file. Move the key into the
// credentials file once, then keep only the choice. If the key cannot be decrypted or moved, the
// old file stays exactly as it is (nothing is overwritten) and the choice is empty for now.
function migrateLegacyConfig (stored) {
  if (!Object.prototype.hasOwnProperty.call(stored, 'provider') && !stored.encryptedApiKey) return stored
  const next = { active: null, models: {}, openrouterZdr: false }
  if (stored.encryptedApiKey && API_KEY_PROVIDERS[stored.provider]) {
    try {
      credentials.setApiKey(stored.provider, credentials.open(stored.encryptedApiKey))
    } catch (error) {
      return next
    }
    next.active = { method: 'apikey', provider: stored.provider, model: stored.model || '' }
    if (stored.model) next.models[`apikey:${stored.provider}`] = stored.model
  }
  writePrivateJson(configPath(), next)
  return next
}

// A saved choice that does not name a real method and provider (hand-edited or from another
// version) counts as no choice, so status screens never fail on it.
function validActive (active) {
  if (!active || typeof active !== 'object' || typeof active.method !== 'string' || !Object.prototype.hasOwnProperty.call(METHODS, active.method)) return null
  const fixed = METHODS[active.method].provider
  const known = active.method === 'apikey' ? API_KEY_PROVIDERS : LOCAL_SERVERS
  const providerOk = fixed ? active.provider === fixed : (typeof active.provider === 'string' && Object.prototype.hasOwnProperty.call(known, active.provider))
  if (!providerOk) return null
  return { method: active.method, provider: active.provider, model: typeof active.model === 'string' ? active.model : '' }
}

function readConfig () {
  const stored = readJson(configPath(), {})
  const migrated = migrateLegacyConfig(stored)
  const address = migrated.custom && typeof migrated.custom.baseUrl === 'string' ? checkCustomUrl(migrated.custom.baseUrl) : { ok: false }
  return {
    active: validActive(migrated.active),
    models: migrated.models && typeof migrated.models === 'object' && !Array.isArray(migrated.models) ? migrated.models : {},
    openrouterZdr: migrated.openrouterZdr === true,
    // re-checked on every read, so a hand-edited unsafe address is never used
    custom: { baseUrl: address.ok ? address.url : '' }
  }
}

function writeConfig (config) {
  writePrivateJson(configPath(), config)
}

function assertMethod (method) {
  if (!METHODS[method]) throw validationError('Unknown sign-in method')
  return method
}

function providerFor (method, provider) {
  assertMethod(method)
  if (METHODS[method].provider) return METHODS[method].provider
  const known = method === 'apikey' ? API_KEY_PROVIDERS : LOCAL_SERVERS
  if (!Object.prototype.hasOwnProperty.call(known, provider)) throw validationError('Unknown provider')
  return provider
}

function choiceKey (method, provider) {
  return `${method}:${provider}`
}

function validateModelId (model) {
  const value = String(model || '').trim()
  if (!value || value.length > 200 || /[\r\n]/.test(value)) throw validationError('Invalid model name')
  return value
}

function curatedModels (provider) {
  return (API_KEY_PROVIDERS[provider] ? API_KEY_PROVIDERS[provider].models : [])
}

function defaultModel (method, provider) {
  if (method === 'apikey') {
    const models = curatedModels(provider)
    return models.length ? (models.find((model) => model.default) || models[0]).id : ''
  }
  if (method === 'openrouter-signin') return curatedModels('openrouter').find((model) => model.default).id
  return ''
}

// Model the user picked for one choice, or its default ('' when the list comes from the server).
function modelFor (config, method, provider) {
  return config.models[choiceKey(method, provider)] || defaultModel(method, provider)
}

function saveSelection ({ method, provider, model }) {
  const resolved = providerFor(method, provider)
  const config = readConfig()
  const chosen = model === undefined ? modelFor(config, method, resolved) : validateModelId(model)
  if (chosen) config.models[choiceKey(method, resolved)] = chosen
  config.active = { method, provider: resolved, model: chosen }
  writeConfig(config)
  return config.active
}

function clearSelection () {
  const config = readConfig()
  config.active = null
  writeConfig(config)
}

function saveSettings (input) {
  const config = readConfig()
  if (Object.prototype.hasOwnProperty.call(input, 'openrouterZdr')) {
    if (typeof input.openrouterZdr !== 'boolean') throw validationError('openrouterZdr must be true or false')
    config.openrouterZdr = input.openrouterZdr
  }
  writeConfig(config)
  return { openrouterZdr: config.openrouterZdr }
}

// Forget the saved choice when its credentials are gone.
function dropSelectionIf (matches) {
  const config = readConfig()
  if (config.active && matches(config.active)) {
    config.active = null
    writeConfig(config)
  }
}

function loadPrivacy () {
  return readJson(PRIVACY_PATH, { providers: {} })
}

function loadRatings () {
  return readJson(RATINGS_PATH, { ratings: {} }).ratings || {}
}

// Quality of a model. A row with `sameAs` is the same model as a tested row on another provider: it takes
// that measurement and keeps its own `testedVia` (where the test ran).
function qualityFor (provider, model) {
  const ratings = loadRatings()
  let entry = ratings[`${provider}:${model}`]
  if (entry && entry.sameAs) {
    const source = ratings[entry.sameAs]
    entry = source ? { ...source, sameAs: entry.sameAs, testedVia: entry.testedVia || source.testedVia } : { rating: null }
  }
  return entry ? { rating: entry.rating === undefined ? null : entry.rating, ...entry } : { rating: null }
}

// Privacy card key for a choice.
function privacyKey (method, provider) {
  if (method === 'chatgpt') return 'chatgpt'
  if (method === 'localserver') return provider
  return provider
}

// A comparison row goes through ChatGPT sign-in when it says so, or is an OpenAI row with a plan.
function comparisonViaChatgpt (row) {
  return row.provider === 'chatgpt' || (row.provider === 'openai' && !!row.plan)
}

// The saved model-comparison.json (rows that are not objects with a string `provider` dropped), or null.
function loadComparison () {
  const file = readJson(process.env.ZADARK_MODEL_COMPARISON_PATH || COMPARISON_PATH, null)
  if (!file || typeof file !== 'object' || !Array.isArray(file.models)) return null
  return { ...file, models: file.models.filter((row) => row && typeof row === 'object' && typeof row.provider === 'string') }
}

// Does this comparison row describe the model of the choice `{ method, provider, model }`?
function comparisonRowMatches (row, choice) {
  if (!choice || choice.model !== row.model) return false
  return choice.method === 'chatgpt'
    ? comparisonViaChatgpt(row)
    : !comparisonViaChatgpt(row) && choice.provider === row.provider
}

// The in-app model comparison (model-comparison.json), each row given the privacy level of its
// provider and `active: true` when it is the model the user has selected. A missing or broken file
// gives an empty list.
function comparison (active) {
  const file = loadComparison()
  if (!file) return { models: [] }
  const privacy = loadPrivacy().providers || {}
  const models = file.models.map((row) => {
    const key = comparisonViaChatgpt(row) ? 'chatgpt' : row.provider
    const level = privacy[key] && privacy[key].level
    const privacyLevel = level || (row.provider === 'local' ? 'green' : 'grey')
    return { ...row, privacy: privacyLevel, active: comparisonRowMatches(row, active) }
  })
  return { ...file, models }
}

function speedEstimateOf (seconds) {
  return { seconds, label: `Ước tính ~${String(seconds).replace('.', ',')} giây (đo khi thử)`, source: 'test' }
}

// Speed to show for a model nobody has timed on this computer yet: the median seconds from our own test
// (model-comparison.json), as an estimate. null when the test has no time for it.
function speedEstimate (choice, file = loadComparison()) {
  const row = file && file.models.find((candidate) => comparisonRowMatches(candidate, choice))
  return row && Number.isFinite(row.secondsMedian) ? speedEstimateOf(row.secondsMedian) : null
}

// Every estimate, by the speed key the backend records timings under (`<provider>:<model>`, `chatgpt:<model>`).
function speedEstimates () {
  const file = loadComparison()
  const estimates = {}
  for (const row of file ? file.models : []) {
    if (row.provider === 'local' || !Number.isFinite(row.secondsMedian)) continue
    estimates[`${comparisonViaChatgpt(row) ? 'chatgpt' : row.provider}:${row.model}`] = speedEstimateOf(row.secondsMedian)
  }
  return estimates
}

module.exports = {
  API_KEY_PROVIDERS,
  checkCustomUrl,
  comparison,
  speedEstimate,
  speedEstimates,
  loadComparison,
  clearCustomSettings,
  customBaseUrl,
  saveCustomBaseUrl,
  CHATGPT_PREFERRED_MODELS,
  CHATGPT_BEST_MODEL,
  recommendedOf,
  LOCAL_SERVERS,
  METHODS,
  COMPARISON_PATH,
  RATINGS_PATH,
  PRIVACY_PATH,
  assertMethod,
  choiceKey,
  clearSelection,
  configPath,
  curatedModels,
  defaultModel,
  dropSelectionIf,
  loadPrivacy,
  loadRatings,
  localServerUrl,
  modelFor,
  privacyKey,
  providerFor,
  qualityFor,
  readConfig,
  saveSelection,
  saveSettings,
  validateModelId,
  validationError
}
