// Cloud AI secrets: API keys and sign-in tokens. One JSON file under the ZaDark data folder, mode 0600.
// Inside Zalo (Electron) every secret string is also encrypted with the OS keychain (safeStorage).
// Secrets never leave this module except through getApiKey() and the pi-ai CredentialStore below.
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')

function dataDir () {
  return process.env.ZADARK_LOCAL_TRANSLATE_DIR || path.join(os.homedir(), '.zadark', 'local-translate')
}

function credentialsPath () {
  if (process.env.ZADARK_CLOUD_TRANSLATE_CREDENTIALS) return process.env.ZADARK_CLOUD_TRANSLATE_CREDENTIALS
  const config = process.env.ZADARK_CLOUD_TRANSLATE_CONFIG
  return path.join(config ? path.dirname(config) : dataDir(), 'cloud-credentials.json')
}

function secureStorage () {
  try {
    const storage = require('electron').safeStorage
    if (!storage || typeof storage.isEncryptionAvailable !== 'function' || !storage.isEncryptionAvailable()) return null
    if (storage.getSelectedStorageBackend && storage.getSelectedStorageBackend() === 'basic_text') return null
    return storage
  } catch (error) {
    return null
  }
}

function credentialsError (message, code) {
  const error = new Error(message)
  error.code = code
  return error
}

function seal (value) {
  const storage = secureStorage()
  return storage ? `enc:${storage.encryptString(value).toString('base64')}` : `plain:${value}`
}

function open (value) {
  if (typeof value !== 'string' || !value) return ''
  if (value.startsWith('plain:')) return value.slice(6)
  const storage = secureStorage()
  if (!storage) throw credentialsError('Secure storage is not available', 'credentials_unreadable')
  try {
    return storage.decryptString(Buffer.from(value.startsWith('enc:') ? value.slice(4) : value, 'base64'))
  } catch (error) {
    throw credentialsError('Stored credential cannot be decrypted', 'credentials_unreadable')
  }
}

function emptyFile () {
  return { version: 1, deviceId: '', apiKeys: {}, oauth: {} }
}

// An unparsable file is moved aside (never deleted) and the store starts empty, so a bad write
// cannot lock the user out of sign-in or make error scrubbing throw.
function quarantine (file) {
  try {
    fs.renameSync(file, `${file}.corrupt-${Date.now()}`)
  } catch (error) {}
}

function readFile () {
  const file = credentialsPath()
  if (!fs.existsSync(file)) return emptyFile()
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
  } catch (error) {
    // A file we cannot read (permissions) is a different problem and is left alone.
    if (!(error instanceof SyntaxError) && error.message !== 'not an object') throw credentialsError('Cloud credentials file cannot be read', 'credentials_unreadable')
    quarantine(file)
    return emptyFile()
  }
  return { ...emptyFile(), ...parsed, apiKeys: parsed.apiKeys || {}, oauth: parsed.oauth || {} }
}

function writeFile (data) {
  const file = credentialsPath()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temporary, JSON.stringify(data, null, 2), { mode: 0o600 })
  if (os.platform() !== 'win32') fs.chmodSync(temporary, 0o600)
  fs.renameSync(temporary, file)
}

// Read-modify-write in one synchronous step: no other writer can interleave.
function update (change) {
  const data = readFile()
  const result = change(data)
  writeFile(data)
  return result
}

function hasApiKey (provider) {
  return !!readFile().apiKeys[provider]
}

function getApiKey (provider) {
  return open(readFile().apiKeys[provider])
}

function setApiKey (provider, key) {
  update((data) => { data.apiKeys[provider] = seal(key) })
}

function deleteApiKey (provider) {
  update((data) => { delete data.apiKeys[provider] })
}

function listApiKeyProviders () {
  return Object.keys(readFile().apiKeys)
}

// Stable id of this installation. Sign in with ChatGPT sends it to OpenAI as the agent host id.
function getDeviceId () {
  const existing = readFile().deviceId
  if (existing) return existing
  const created = crypto.randomUUID()
  update((data) => { data.deviceId = data.deviceId || created })
  return readFile().deviceId
}

const SECRET_FIELDS = ['access', 'refresh']

function sealOAuth (credential) {
  const stored = { ...credential }
  SECRET_FIELDS.forEach((field) => {
    if (typeof stored[field] === 'string' && stored[field]) stored[field] = seal(stored[field])
  })
  return stored
}

function openOAuth (stored) {
  const credential = { ...stored }
  SECRET_FIELDS.forEach((field) => {
    if (typeof credential[field] === 'string') credential[field] = open(credential[field])
  })
  return credential
}

function readOAuth (providerId) {
  const stored = readFile().oauth[providerId]
  return stored ? openOAuth(stored) : undefined
}

function deleteOAuth (providerId) {
  update((data) => { delete data.oauth[providerId] })
}

// A readable name for the signed-in account, from the (unverified, local) claims in the stored
// access token when it is a JWT: ChatGPT puts the e-mail there. null when it carries none
// (OpenRouter's token is an API key). Tokens and account ids are never returned.
function accountNameOf (providerId) {
  try {
    const credential = readOAuth(providerId)
    const parts = credential && typeof credential.access === 'string' ? credential.access.split('.') : []
    if (parts.length !== 3) return null
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    const profile = claims['https://api.openai.com/profile'] || {}
    const name = [profile.email, claims.email, claims.preferred_username, claims.name].find((value) => typeof value === 'string' && value.trim())
    return name ? name.trim().slice(0, 120) : null
  } catch (error) {
    return null
  }
}

// Sign-in state without secrets, for status screens.
function oauthInfo (providerId) {
  const stored = readFile().oauth[providerId]
  if (!stored) return null
  return {
    signedIn: true,
    expires: Number.isFinite(stored.expires) && stored.expires < Number.MAX_SAFE_INTEGER ? stored.expires : null,
    account: accountNameOf(providerId)
  }
}

// pi-ai CredentialStore for the sign-in providers. `modify` serialises the read-refresh-write
// cycle per provider so two requests never rotate the same refresh token twice.
class OAuthCredentialStore {
  constructor () {
    this.chains = new Map()
  }

  async read (providerId) {
    const credential = readOAuth(providerId)
    return credential ? { type: 'oauth', ...credential } : undefined
  }

  async list () {
    return Object.keys(readFile().oauth).map((providerId) => ({ providerId, type: 'oauth' }))
  }

  modify (providerId, change) {
    const previous = this.chains.get(providerId) || Promise.resolve()
    const run = previous.catch(() => {}).then(async () => {
      const current = await this.read(providerId)
      const next = await change(current)
      if (!next) return current
      const { type, ...fields } = next
      update((data) => { data.oauth[providerId] = sealOAuth(fields) })
      return next
    })
    this.chains.set(providerId, run)
    return run
  }

  async delete (providerId) {
    await (this.chains.get(providerId) || Promise.resolve()).catch(() => {})
    deleteOAuth(providerId)
  }
}

// Every stored secret, so error text can be scrubbed before it leaves the process.
function allSecrets () {
  const values = []
  const collect = (read) => {
    try {
      values.push(...[].concat(read()))
    } catch (error) {}
  }
  let data
  try {
    data = readFile()
  } catch (error) {
    return []
  }
  Object.values(data.apiKeys).forEach((value) => collect(() => open(value)))
  Object.keys(data.oauth).forEach((id) => collect(() => {
    const credential = readOAuth(id)
    return SECRET_FIELDS.map((field) => credential[field])
  }))
  return values.filter((value) => typeof value === 'string' && value.length >= 6)
}

module.exports = {
  OAuthCredentialStore,
  allSecrets,
  credentialsPath,
  dataDir,
  deleteApiKey,
  deleteOAuth,
  getApiKey,
  getDeviceId,
  hasApiKey,
  listApiKeyProviders,
  oauthInfo,
  open,
  readOAuth,
  seal,
  setApiKey
}
