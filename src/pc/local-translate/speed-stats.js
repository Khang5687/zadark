// Real translate time per model on this computer: a small rolling median, kept on disk.
// Key: "<provider>:<model>" for cloud AI, "local:<model>" for the model that runs on this computer.
const fs = require('fs')
const os = require('os')
const path = require('path')
const estimates = require('./speed-estimates.json')

const WINDOW = 20
const MAX_KEYS = 200

function statsPath () {
  const dir = process.env.ZADARK_LOCAL_TRANSLATE_DIR || path.join(os.homedir(), '.zadark', 'local-translate')
  return path.join(dir, 'speed-stats.json')
}

let loaded = null
let flushTimer = null

function load () {
  if (loaded) return loaded
  loaded = { path: statsPath(), samples: {} }
  try {
    const parsed = JSON.parse(fs.readFileSync(loaded.path, 'utf8'))
    if (parsed && typeof parsed.samples === 'object') loaded.samples = parsed.samples
  } catch (error) {}
  return loaded
}

// Written through a private temporary file and renamed, so a crash never leaves half a file.
function flush () {
  flushTimer = null
  const stats = load()
  const temporary = `${stats.path}.${process.pid}.tmp`
  try {
    fs.mkdirSync(path.dirname(stats.path), { recursive: true })
    fs.writeFileSync(temporary, JSON.stringify({ version: 1, samples: stats.samples }), { mode: 0o600 })
    if (os.platform() !== 'win32') fs.chmodSync(temporary, 0o600)
    fs.renameSync(temporary, stats.path)
  } catch (error) {
    try { fs.unlinkSync(temporary) } catch (unlinkError) {}
  }
}

function median (values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

// Cached answers must not be recorded: only calls that really ran a model.
function recordSpeed (key, milliseconds) {
  if (!key || !Number.isFinite(milliseconds) || milliseconds <= 0) return
  const stats = load()
  const list = (stats.samples[key] || []).concat(Math.round(milliseconds)).slice(-WINDOW)
  stats.samples[key] = list
  const keys = Object.keys(stats.samples)
  if (keys.length > MAX_KEYS) delete stats.samples[keys[0]]
  if (!flushTimer) {
    flushTimer = setTimeout(flush, 2000)
    if (flushTimer.unref) flushTimer.unref()
  }
}

function speedFor (key) {
  const list = load().samples[key]
  if (!list || !list.length) return { count: 0, medianMs: null, medianSeconds: null }
  const value = median(list)
  return { count: list.length, medianMs: value, medianSeconds: Number((value / 1000).toFixed(2)) }
}

function allSpeeds () {
  const stats = load()
  return Object.fromEntries(Object.keys(stats.samples).map((key) => [key, speedFor(key)]))
}

function cpuThreads () {
  return typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length
}

// Which row of speed-estimates.json describes this computer.
function classifyComputer (hardware, cpuModel = (os.cpus()[0] || {}).model || '', threads = cpuThreads()) {
  if (hardware.platform === 'darwin' && hardware.arch === 'arm64') {
    if (/Apple M\d+ (Pro|Max|Ultra)/i.test(cpuModel)) return 'mac-pro-max'
    if (/Apple M1\b/i.test(cpuModel)) return 'mac-m1'
    if (/Apple M\d+/i.test(cpuModel)) return 'mac-m2-m3-base'
    return 'unknown'
  }
  const nvidia = (hardware.gpuNames || []).some((name) => /nvidia/i.test(name))
  if (nvidia && hardware.gpuMemoryGb > 0) {
    if (hardware.gpuMemoryGb >= 10) return 'nvidia-12gb'
    if (hardware.gpuMemoryGb >= 7) return 'nvidia-8gb'
    return 'nvidia-6gb'
  }
  if (hardware.accelerator !== 'cpu' && (hardware.gpuNames || []).length) return 'unknown'
  if (threads >= 8) return 'cpu-fast'
  if (threads <= 4) return 'cpu-old'
  return 'unknown'
}

// Before-download estimate for the local models on this computer.
function localEstimates (hardware) {
  const classId = classifyComputer(hardware)
  const known = estimates.classes[classId] ? classId : 'unknown'
  const entry = estimates.classes[known] || { name: '', estimates: {} }
  return {
    class: known,
    className: entry.name,
    estimated: true,
    models: Object.fromEntries(estimates.models.map((model) => [model, {
      ...((entry.estimates || {})[model] || { unavailable: true }),
      label: estimates.labels[model]
    }]))
  }
}

module.exports = {
  allSpeeds,
  classifyComputer,
  flush,
  localEstimates,
  recordSpeed,
  speedFor
}
