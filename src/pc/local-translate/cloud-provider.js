// Cloud AI choices: which AI ZaDark can reach, the saved selection, privacy cards and quality labels.
// Secrets live in cloud-credentials.js, never here.
const fs = require('fs')
const os = require('os')
const path = require('path')
const credentials = require('./cloud-credentials')

const PRIVACY_PATH = path.join(__dirname, 'cloud-privacy.json')
const RATINGS_PATH = path.join(__dirname, 'model-ratings.json')

// How the user reaches an AI. `provider` is fixed for the two sign-ins.
const METHODS = {
  chatgpt: { provider: 'openai', name: 'Đăng nhập ChatGPT' },
  'openrouter-signin': { provider: 'openrouter', name: 'Đăng nhập OpenRouter' },
  apikey: { provider: null, name: 'API key' },
  localserver: { provider: null, name: 'AI chạy trên máy bạn (Ollama, LM Studio)' }
}

// API-key providers. `id` is the pi-ai provider id. Default model = the newest one that scored best in our own
// chat test where we could reach the provider (docs/translate-quality.md, "Recommended default per provider").
// `note` is the honest one-line label from that doc. Only models measured on a direct route carry a quality
// number (model-ratings.json); every other model says "Chưa kiểm chứng tiếng Việt" (owner Q33, Q34).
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
      { id: 'gemini-3.8-flash', default: true, note: UNVERIFIED },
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
      { id: 'gpt-6-luna', default: true, note: 'Rất tốt, nhanh hơn Astra (khoảng 2 giây). Đôi lúc dịch quá trang trọng (tôi/bạn). Tin nhắn gửi lên OpenAI.' },
      { id: 'gpt-6.3-astra', note: 'Tốt nhất trong bài thử: hiểu xưng hô và giọng điệu cả hai chiều, khoảng 3 giây. Tin nhắn gửi lên OpenAI.' },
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
      { id: 'deepseek-flash', default: true, note: `${UNVERIFIED} Dữ liệu có thể bị dùng để huấn luyện.` },
      { id: 'deepseek-v4-pro', note: `${UNVERIFIED} Dữ liệu có thể bị dùng để huấn luyện.` }
    ]
  },
  openrouter: {
    name: 'OpenRouter',
    company: 'OpenRouter',
    keyUrl: 'https://openrouter.ai/settings/keys',
    keyHint: 'sk-or-...',
    models: [
      { id: 'openai/gpt-6-luna', default: true, note: UNVERIFIED },
      { id: 'google/gemini-3.8-flash', note: UNVERIFIED },
      { id: 'anthropic/claude-sonnet-5.5', note: UNVERIFIED },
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
      { id: 'openai/gpt-oss-120b', default: true, note: UNVERIFIED },
      { id: 'openai/gpt-oss-20b', note: UNVERIFIED }
    ]
  },
  xai: {
    name: 'xAI (Grok)',
    company: 'xAI',
    keyUrl: 'https://console.x.ai/team/default/api-keys',
    keyHint: 'xai-...',
    models: [
      { id: 'grok-4.7', default: true, note: UNVERIFIED },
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
      { id: 'mistral-large-4', default: true, note: UNVERIFIED },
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
      { id: 'MiniMax-M3.1-Flash', default: true, note: UNVERIFIED },
      { id: 'MiniMax-M3', note: UNVERIFIED }
    ]
  }
}

// ChatGPT's own model list comes from OpenAI per account; these are only tie-break preferences.
const CHATGPT_PREFERRED_MODELS = ['gpt-6.3-astra', 'gpt-6-luna', 'gpt-5.6-luna', 'gpt-5.4-mini', 'gpt-5-mini', 'gpt-5.4-nano']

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
  return {
    active: validActive(migrated.active),
    models: migrated.models && typeof migrated.models === 'object' && !Array.isArray(migrated.models) ? migrated.models : {},
    openrouterZdr: migrated.openrouterZdr === true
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
    return (models.find((model) => model.default) || models[0]).id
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

function qualityFor (provider, model) {
  const entry = loadRatings()[`${provider}:${model}`]
  return entry ? { rating: entry.rating === undefined ? null : entry.rating, ...entry } : { rating: null }
}

// Privacy card key for a choice.
function privacyKey (method, provider) {
  if (method === 'chatgpt') return 'chatgpt'
  if (method === 'localserver') return provider
  return provider
}

module.exports = {
  API_KEY_PROVIDERS,
  CHATGPT_PREFERRED_MODELS,
  LOCAL_SERVERS,
  METHODS,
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
