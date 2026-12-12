// Electron's Zalo.exe is a GUI exe: its stdout is lost. Send console output to a file instead.
// usage (PowerShell, ELECTRON_RUN_AS_NODE=1): Zalo.exe electron-wrap.js <script.js> <out file> [script args]
const fs = require('fs')
const util = require('util')
const [script, outFile, ...rest] = process.argv.slice(2)
fs.writeFileSync(outFile, `node ${process.version} ${process.arch} electron ${process.versions.electron}\n`)
const write = (...args) => fs.appendFileSync(outFile, util.format(...args) + '\n')
console.log = write
console.error = write
console.warn = write
process.on('uncaughtException', (error) => write('CRASH', error && error.stack))
process.on('unhandledRejection', (error) => write('CRASH rejection', error && error.stack))
process.argv = [process.argv[0], script, ...rest]
require(script)
