// @vitest-environment node
const childProcess = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zadark-probes-'))
process.env.ZADARK_LOCAL_TRANSLATE_RUNTIME_DIR = path.join(tempDir, 'runtime')
process.env.ZADARK_LOCAL_TRANSLATE_DIR = path.join(tempDir, 'data')
process.env.ZADARK_ZALO_DATA_DIR = path.join(tempDir, 'zalo')
// Every probe asks again, so these tests see each call that starts a process.
process.env.ZADARK_LOCAL_TRANSLATE_RUNTIME_STATUS_TTL_MS = '0'
process.env.ZADARK_LOCAL_TRANSLATE_HARDWARE_STATUS_TTL_MS = '0'
const backend = require('../src/pc/local-translate/backend')

function makeRuntime (name) {
  const dir = path.join(tempDir, name)
  fs.mkdirSync(dir, { recursive: true })
  const server = path.join(dir, 'llama-server')
  fs.writeFileSync(server, '')
  fs.writeFileSync(path.join(dir, 'llama-cli'), '')
  return { id: name, runtime: 'llama.cpp', runtimeCandidates: [server] }
}

describe('local translate probes', () => {
  let calls
  let running
  let maxRunning
  let execFile
  let execFileSync

  beforeEach(() => {
    calls = []
    running = 0
    maxRunning = 0
    execFileSync = vi.spyOn(childProcess, 'execFileSync')
    // Stands in for every child process: takes 30 ms, counts how many run at once.
    execFile = vi.spyOn(childProcess, 'execFile').mockImplementation((command, args, options, callback) => {
      calls.push({ command: path.basename(command), args, options })
      running += 1
      maxRunning = Math.max(maxRunning, running)
      setTimeout(() => {
        running -= 1
        callback(null, '')
      }, 30)
      return {}
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shares one device check between concurrent callers of the same runtime', async () => {
    const variant = makeRuntime('shared-runtime')
    const results = await Promise.all(Array.from({ length: 6 }, () => backend.probeRuntime(variant)))

    expect(results.every((result) => result.available)).toBe(true)
    expect(calls.filter((call) => call.command === 'llama-cli')).toHaveLength(1)
    expect(maxRunning).toBe(1)
  })

  it('runs at most one probe at a time across runtimes and hardware', async () => {
    const first = makeRuntime('first-runtime')
    const second = makeRuntime('second-runtime')
    await Promise.all([
      backend.probeRuntime(first),
      backend.probeHardware(),
      backend.probeRuntime(second),
      backend.probeHardware(),
      backend.probeRuntime(first)
    ])

    expect(maxRunning).toBe(1)
    expect(calls.filter((call) => call.command === 'llama-cli')).toHaveLength(2)
    // two concurrent hardware requests share one set of GPU queries
    expect(calls.filter((call) => call.command === 'nvidia-smi')).toHaveLength(1)
  })

  it('never blocks the main process with a synchronous child process', async () => {
    await backend.probeHardware()
    await backend.probeRuntime(makeRuntime('async-runtime'))
    await backend.resolveVariant({
      defaultModel: 'test',
      variants: [{ id: 'async-variant', model: 'test', platform: '*', arch: '*', accelerator: 'cpu', runtime: 'test', serverCommand: process.execPath }]
    })

    expect(execFile).toHaveBeenCalled()
    expect(execFileSync).not.toHaveBeenCalled()
  })

  it('gives the Windows GPU query 20 seconds and keeps the other checks at 5', async () => {
    vi.spyOn(os, 'platform').mockReturnValue('win32')
    await backend.probeHardware()

    const gpu = calls.find((call) => call.command === 'powershell.exe')
    expect(gpu.options.timeout).toBe(20000)
    expect(gpu.args.join(' ')).toContain('Win32_VideoController')
    expect(calls.find((call) => call.command === 'nvidia-smi').options.timeout).toBe(5000)
  })

  it('checks a downloaded runtime with the 30 second device check, after the VC runtime step', async () => {
    const variant = makeRuntime('device-check-runtime')
    await backend.probeRuntime(variant)

    const check = calls.find((call) => call.command === 'llama-cli')
    expect(check.args).toEqual(['--list-devices'])
    expect(check.options.timeout).toBe(30000)
  })

  it('reads the last probe without starting anything', () => {
    expect(backend.runtimeStatus({ id: 'never-probed', serverCommand: process.execPath })).toMatchObject({ available: false, pending: true })
    expect(backend.detectHardware()).toHaveProperty('accelerator')
    expect(execFile).not.toHaveBeenCalled()
  })

  it('gives the MLX import check the 30 second device check timeout', async () => {
    await backend.probeRuntime({ id: 'mlx-timeout', runtime: 'mlx', runtimeCandidates: [process.execPath] })

    const check = calls.find((call) => call.args.join(' ') === '-c import mlx_lm.server')
    expect(check).toBeTruthy()
    expect(check.options.timeout).toBe(30000)
  })

  it('answers a cloud failure at once, without waiting for any device probe', async () => {
    // a child process that never answers would hang the old code, which probed hardware first
    execFile.mockImplementation(() => ({}))
    const failure = await backend.cloudFailure(new Error('401 invalid api key'), {}, { method: 'apikey' })

    expect(failure.code).toBe('invalid_key')
    expect(typeof failure.localModelInstalled).toBe('boolean')
    expect(execFile).not.toHaveBeenCalled()
  })
})
