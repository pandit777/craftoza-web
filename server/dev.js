import { spawn } from 'node:child_process'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const apiPath = fileURLToPath(new URL('./index.js', import.meta.url))
const vitePath = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const api = spawn(process.execPath, [apiPath], {
  env: { ...process.env, API_ONLY: 'true' },
  stdio: 'inherit',
})
const frontend = spawn(process.execPath, [vitePath, '--host', '127.0.0.1'], {
  stdio: 'inherit',
})

let stopping = false
function stopChildren(code = 0) {
  if (stopping) return
  stopping = true
  api.kill()
  frontend.kill()
  process.exitCode = code
}

api.on('error', (error) => {
  console.error('Could not start the API process:', error)
  stopChildren(1)
})
frontend.on('error', (error) => {
  console.error('Could not start the frontend process:', error)
  stopChildren(1)
})
api.on('exit', (code) => {
  if (!stopping) stopChildren(code || 0)
})
frontend.on('exit', (code) => {
  if (!stopping) stopChildren(code || 0)
})
process.on('SIGINT', () => stopChildren(0))
process.on('SIGTERM', () => stopChildren(0))
