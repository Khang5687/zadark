/* global AbortController, MessageChannel */
// Web APIs that pi-ai and its SDKs take from Node 22, missing in Node 16 (Zalo for Windows runs Electron 22).
// esbuild `inject` hands these to the Node 16 bundle only: Zalo's own globals are never changed.
// Each one is the host's own when it has it.
import { Blob as BufferBlob } from 'buffer'
import { webcrypto } from 'crypto'
import * as webStreams from 'stream/web'
import * as undici from 'undici'
import { deserialize, serialize } from 'v8'

const host = globalThis
const own = (name, fallback) => (typeof host[name] === 'undefined' ? fallback : host[name])

function abortSignalAny (signals) {
  const controller = new AbortController()
  const list = Array.from(signals)
  const aborted = list.find((signal) => signal.aborted)
  if (aborted) {
    controller.abort(aborted.reason)
    return controller.signal
  }
  const onAbort = (event) => {
    list.forEach((signal) => signal.removeEventListener('abort', onAbort))
    controller.abort(event.target.reason)
  }
  list.forEach((signal) => signal.addEventListener('abort', onAbort))
  return controller.signal
}

function withAbortSignalAny (NativeAbortSignal) {
  if (typeof NativeAbortSignal.any === 'function') return NativeAbortSignal
  // Same prototype, so `signal instanceof AbortSignal` still holds for every native signal.
  function AbortSignal () {
    throw new TypeError('Illegal constructor')
  }
  AbortSignal.prototype = NativeAbortSignal.prototype
  AbortSignal.abort = (reason) => NativeAbortSignal.abort(reason)
  AbortSignal.timeout = (ms) => NativeAbortSignal.timeout(ms)
  AbortSignal.any = abortSignalAny
  return AbortSignal
}

function withUrlCanParse (NativeURL) {
  if (typeof NativeURL.canParse === 'function') return NativeURL
  // `new URL(...)` returns a native URL; the shared prototype keeps `instanceof URL` true.
  function URL (url, base) {
    return base === undefined ? new NativeURL(url) : new NativeURL(url, base)
  }
  URL.prototype = NativeURL.prototype
  URL.createObjectURL = (...args) => NativeURL.createObjectURL(...args)
  URL.revokeObjectURL = (...args) => NativeURL.revokeObjectURL(...args)
  URL.canParse = (url, base) => {
    try {
      URL(url, base)
      return true
    } catch (error) {
      return false
    }
  }
  return URL
}

function findDOMException () {
  if (typeof host.DOMException === 'function') return host.DOMException
  const { port1, port2 } = new MessageChannel()
  try {
    port1.postMessage(() => {})
  } catch (error) {
    return error.constructor
  } finally {
    port1.close()
    port2.close()
  }
}

const fetchPolyfill = own('fetch', undici.fetch)
const HeadersPolyfill = own('Headers', undici.Headers)
const RequestPolyfill = own('Request', undici.Request)
const ResponsePolyfill = own('Response', undici.Response)
const FormDataPolyfill = own('FormData', undici.FormData)
const FilePolyfill = own('File', undici.File)
const BlobPolyfill = own('Blob', BufferBlob)
const ReadableStreamPolyfill = own('ReadableStream', webStreams.ReadableStream)
const WritableStreamPolyfill = own('WritableStream', webStreams.WritableStream)
const TransformStreamPolyfill = own('TransformStream', webStreams.TransformStream)
const TextDecoderStreamPolyfill = own('TextDecoderStream', webStreams.TextDecoderStream)
const TextEncoderStreamPolyfill = own('TextEncoderStream', webStreams.TextEncoderStream)
const structuredClonePolyfill = own('structuredClone', (value) => deserialize(serialize(value)))
const cryptoPolyfill = own('crypto', webcrypto)
const DOMExceptionPolyfill = findDOMException()
const AbortSignalPolyfill = withAbortSignalAny(host.AbortSignal)
const URLPolyfill = withUrlCanParse(host.URL)

export {
  fetchPolyfill as fetch,
  HeadersPolyfill as Headers,
  RequestPolyfill as Request,
  ResponsePolyfill as Response,
  FormDataPolyfill as FormData,
  FilePolyfill as File,
  BlobPolyfill as Blob,
  ReadableStreamPolyfill as ReadableStream,
  WritableStreamPolyfill as WritableStream,
  TransformStreamPolyfill as TransformStream,
  TextDecoderStreamPolyfill as TextDecoderStream,
  TextEncoderStreamPolyfill as TextEncoderStream,
  structuredClonePolyfill as structuredClone,
  cryptoPolyfill as crypto,
  DOMExceptionPolyfill as DOMException,
  AbortSignalPolyfill as AbortSignal,
  URLPolyfill as URL
}
