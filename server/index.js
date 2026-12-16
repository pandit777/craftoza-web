import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { DatabaseSync } from 'node:sqlite'
import process from 'node:process'
import { services } from './services.js'
import { checkPortfolioAvailability } from './portfolio-health.js'
import { createSheetLead, HttpError, requiredText, validateSelections } from './lead-utils.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const databasePath = resolve(process.env.DATABASE_PATH || resolve(root, 'server', 'data', 'craftoza.sqlite'))
const distPath = resolve(root, 'dist')
const port = Number(process.env.PORT || 3001)
const allowedOrigin = process.env.CORS_ORIGIN
const sheetsWebhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL
const sheetsWebhookToken = process.env.GOOGLE_SHEETS_WEBHOOK_TOKEN
const maxBodyBytes = 16 * 1024
const host = process.env.HOST || (process.env.API_ONLY === 'true' ? '127.0.0.1' : '0.0.0.0')
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

await mkdir(dirname(databasePath), { recursive: true })
const db = new DatabaseSync(databasePath)
db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS services (
    slug TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    summary TEXT NOT NULL,
    description TEXT NOT NULL,
    starting_price INTEGER,
    price_unit TEXT NOT NULL,
    icon TEXT NOT NULL,
    features_json TEXT NOT NULL,
    packages_json TEXT NOT NULL,
    selection_groups_json TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    service_slug TEXT NOT NULL REFERENCES services(slug),
    budget TEXT NOT NULL,
    message TEXT NOT NULL,
    selections_json TEXT NOT NULL DEFAULT '{}',
    sheet_sync_status TEXT NOT NULL DEFAULT 'not_configured',
    sheet_sync_error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`)

const serviceColumns = db.prepare('PRAGMA table_info(services)').all()
if (!serviceColumns.some((column) => column.name === 'selection_groups_json')) {
  db.exec("ALTER TABLE services ADD COLUMN selection_groups_json TEXT NOT NULL DEFAULT '[]'")
}
const leadColumns = db.prepare('PRAGMA table_info(leads)').all()
if (!leadColumns.some((column) => column.name === 'selections_json')) {
  db.exec("ALTER TABLE leads ADD COLUMN selections_json TEXT NOT NULL DEFAULT '{}'")
}
if (!leadColumns.some((column) => column.name === 'sheet_sync_status')) {
  db.exec("ALTER TABLE leads ADD COLUMN sheet_sync_status TEXT NOT NULL DEFAULT 'not_configured'")
}
if (!leadColumns.some((column) => column.name === 'sheet_sync_error')) {
  db.exec("ALTER TABLE leads ADD COLUMN sheet_sync_error TEXT NOT NULL DEFAULT ''")
}

const insertService = db.prepare(`
  INSERT OR IGNORE INTO services (
    slug, title, category, summary, description, starting_price, price_unit,
    icon, features_json, packages_json, selection_groups_json
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)
const updateService = db.prepare(`
  UPDATE services SET
    title = ?, category = ?, summary = ?, description = ?, starting_price = ?,
    price_unit = ?, icon = ?, features_json = ?, packages_json = ?,
    selection_groups_json = ?
  WHERE slug = ?
`)

for (const service of services) {
  const values = [
    service.title,
    service.category,
    service.summary,
    service.description,
    service.startingPrice,
    service.priceUnit,
    service.icon,
    JSON.stringify(service.features),
    JSON.stringify(service.packages),
    JSON.stringify(service.selectionGroups),
  ]
  insertService.run(
    service.slug,
    ...values,
  )
  updateService.run(...values, service.slug)
}

const getService = db.prepare('SELECT * FROM services WHERE slug = ?')
const listServices = db.prepare('SELECT * FROM services ORDER BY rowid')
const insertLead = db.prepare(`
  INSERT INTO leads (
    id, name, whatsapp, service_slug, budget, message, selections_json,
    sheet_sync_status, sheet_sync_error, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)
const updateLeadSync = db.prepare('UPDATE leads SET sheet_sync_status = ?, sheet_sync_error = ? WHERE id = ?')
const listUnsentLeads = db.prepare(`
  SELECT id, name, whatsapp, service_slug, budget, message, selections_json, created_at
  FROM leads
  WHERE sheet_sync_status != 'synced'
  ORDER BY created_at
`)

function serializeService(service) {
  if (!service) return null

  return {
    slug: service.slug,
    title: service.title,
    category: service.category,
    summary: service.summary,
    description: service.description,
    startingPrice: service.starting_price,
    priceUnit: service.price_unit,
    icon: service.icon,
    features: JSON.parse(service.features_json),
    packages: JSON.parse(service.packages_json),
    selectionGroups: JSON.parse(service.selection_groups_json),
  }
}

async function syncLeadToSheet(lead, service, selections) {
  if (!sheetsWebhookUrl && !sheetsWebhookToken) {
    return { status: 'not_configured', error: '' }
  }
  if (!sheetsWebhookUrl || !sheetsWebhookToken) {
    return { status: 'failed', error: 'Both Google Sheets webhook settings are required.' }
  }

  try {
    const response = await fetch(sheetsWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createSheetLead(lead, service, selections, sheetsWebhookToken)),
      signal: AbortSignal.timeout(15000),
    })
    const responseText = await response.text()
    let result
    try {
      result = JSON.parse(responseText)
    } catch {
      throw new Error('Apps Script returned an invalid response.')
    }
    if (!response.ok || result.ok !== true) {
      throw new Error(result.error || `Apps Script returned HTTP ${response.status}.`)
    }
    return { status: 'synced', error: '' }
  } catch (error) {
    console.error('Google Sheets lead sync failed:', error.message)
    return { status: 'failed', error: error.message.slice(0, 300) }
  }
}

async function retryUnsentLeads() {
  if (!sheetsWebhookUrl || !sheetsWebhookToken) return

  const leads = listUnsentLeads.all()
  if (leads.length === 0) return

  let synced = 0
  let failed = 0
  for (const row of leads) {
    try {
      const service = serializeService(getService.get(row.service_slug))
      if (!service) throw new Error('The saved lead references an unknown service.')
      const selections = JSON.parse(row.selections_json)
      const lead = {
        id: row.id,
        name: row.name,
        whatsapp: row.whatsapp,
        service: row.service_slug,
        budget: row.budget,
        message: row.message,
        createdAt: row.created_at,
      }
      const result = await syncLeadToSheet(lead, service, selections)
      updateLeadSync.run(result.status, result.error, row.id)
      if (result.status === 'synced') synced += 1
      else failed += 1
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error(`Could not retry saved lead ${row.id}:`, message)
      updateLeadSync.run('failed', message.slice(0, 300), row.id)
      failed += 1
    }
  }

  console.log(`Google Sheets retry complete: ${synced} synced, ${failed} still pending.`)
}

function sendJson(response, status, data, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers,
  })
  response.end(JSON.stringify(data))
}

function applyCors(request, response) {
  const origin = request.headers.origin
  if (allowedOrigin && origin && origin !== allowedOrigin) {
    throw new HttpError(403, 'This origin is not allowed.')
  }
  response.setHeader('Access-Control-Allow-Origin', allowedOrigin || '*')
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  response.setHeader('Vary', 'Origin')
}

async function readJsonBody(request) {
  let bytes = 0
  const chunks = []
  for await (const chunk of request) {
    bytes += chunk.length
    if (bytes > maxBodyBytes) throw new HttpError(413, 'Request body is too large.')
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.')
  }
}

async function serveStatic(pathname, response) {
  const requestedPath = pathname === '/' ? '/index.html' : decodeURIComponent(pathname)
  let filePath = resolve(distPath, `.${requestedPath}`)
  if (filePath !== distPath && !filePath.startsWith(`${distPath}${sep}`)) {
    throw new HttpError(400, 'Invalid path.')
  }

  if (existsSync(filePath) && !extname(requestedPath)) {
    const directoryIndex = resolve(filePath, 'index.html')
    if (existsSync(directoryIndex)) {
      filePath = directoryIndex
    } else {
      throw new HttpError(404, 'File not found.')
    }
  }

  if (existsSync(filePath)) {
    const contents = await readFile(filePath)
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream',
    })
    response.end(contents)
    return
  }

  if (extname(requestedPath)) throw new HttpError(404, 'File not found.')
  const html = await readFile(resolve(distPath, '404.html'))
  response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
  response.end(html)
}

const server = createServer(async (request, response) => {
  try {
    applyCors(request, response)
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`)
    const { pathname } = url

    if (request.method === 'OPTIONS') {
      response.writeHead(204)
      response.end()
      return
    }

    if (request.method === 'GET' && pathname === '/api/health') {
      sendJson(response, 200, { status: 'ok', sheetSyncConfigured: Boolean(sheetsWebhookUrl && sheetsWebhookToken) })
      return
    }

    if (request.method === 'GET' && pathname === '/api/portfolio') {
      const projects = await checkPortfolioAvailability()
      sendJson(response, 200, { projects }, {
        'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=30',
      })
      return
    }

    if (request.method === 'GET' && pathname === '/api/services') {
      sendJson(response, 200, { services: listServices.all().map(serializeService) })
      return
    }

    const serviceMatch = pathname.match(/^\/api\/services\/([a-z0-9-]+)$/)
    if (request.method === 'GET' && serviceMatch) {
      const service = serializeService(getService.get(serviceMatch[1]))
      if (!service) throw new HttpError(404, 'Service not found.')
      sendJson(response, 200, { service })
      return
    }

    if (request.method === 'POST' && pathname === '/api/leads') {
      const body = await readJsonBody(request)
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'Request body must be a JSON object.')
      }
      const name = requiredText(body.name, 'Name', 100)
      const whatsapp = requiredText(body.whatsapp, 'WhatsApp number', 40)
      const serviceSlug = requiredText(body.service, 'Service', 80)
      const message = requiredText(body.message, 'Project details', 1200)
      if (body.budget !== undefined && typeof body.budget !== 'string') {
        throw new HttpError(400, 'Budget must be text.')
      }
      const budget = typeof body.budget === 'string' ? body.budget.trim().slice(0, 100) : ''
      const service = serializeService(getService.get(serviceSlug))
      if (!service) throw new HttpError(400, 'Choose a valid service.')
      const selections = validateSelections(body.selections, service)

      const lead = {
        id: randomUUID(),
        name,
        whatsapp,
        service: serviceSlug,
        budget,
        message,
        selections: JSON.stringify(selections),
        createdAt: new Date().toISOString(),
      }
      insertLead.run(
        lead.id,
        lead.name,
        lead.whatsapp,
        lead.service,
        lead.budget,
        lead.message,
        lead.selections,
        'pending',
        '',
        lead.createdAt,
      )
      const sheetSync = await syncLeadToSheet(lead, service, selections)
      updateLeadSync.run(sheetSync.status, sheetSync.error, lead.id)
      sendJson(response, 201, {
        lead: { id: lead.id, createdAt: lead.createdAt },
        sheetSync: { status: sheetSync.status },
      })
      return
    }

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      throw new HttpError(404, 'API endpoint not found.')
    }
    if (request.method === 'GET' && process.env.API_ONLY !== 'true') {
      await serveStatic(pathname, response)
      return
    }
    throw new HttpError(404, 'Not found.')
  } catch (error) {
    if (error instanceof HttpError) {
      sendJson(response, error.status, { error: error.message })
      return
    }
    console.error('Request failed:', error)
    sendJson(response, 500, { error: 'An unexpected server error occurred.' })
  }
})

server.on('error', (error) => {
  console.error('Could not start API server:', error)
  process.exitCode = 1
})

server.listen(port, host, () => {
  console.log(`Craftoza API listening at http://127.0.0.1:${port}`)
  retryUnsentLeads().catch((error) => {
    console.error('Could not retry saved Google Sheets leads:', error)
  })
})
