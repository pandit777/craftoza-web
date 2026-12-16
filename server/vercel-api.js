import { randomUUID } from 'node:crypto'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { services } from './services.js'
import { checkPortfolioAvailability } from './portfolio-health.js'
import { createSheetLead, HttpError, requiredText, validateSelections } from './lead-utils.js'

const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL
const webhookToken = process.env.GOOGLE_SHEETS_WEBHOOK_TOKEN
const maxBodyBytes = 16 * 1024

class SheetSyncError extends Error {}

function sendJson(response, status, data, headers = {}) {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  for (const [name, value] of Object.entries(headers)) {
    response.setHeader(name, value)
  }
  response.end(JSON.stringify(data))
}

function allowMethod(request, response, method) {
  if (request.method === method) return true
  response.setHeader('Allow', method)
  sendJson(response, 405, { error: 'Method not allowed.' })
  return false
}

function handleError(response, error) {
  if (error instanceof HttpError) {
    sendJson(response, error.status, { error: error.message })
    return
  }
  if (error instanceof SheetSyncError) {
    console.error('Vercel Google Sheets lead sync failed:', error.message)
    sendJson(response, 502, { error: 'The inquiry could not be saved. Please try again later.' })
    return
  }
  console.error('Vercel API request failed:', error)
  sendJson(response, 500, { error: 'An unexpected server error occurred.' })
}

async function readJsonBody(request) {
  if (request.body !== undefined) {
    if (Buffer.isBuffer(request.body)) return parseJson(request.body.toString('utf8'))
    if (typeof request.body === 'string') return parseJson(request.body)
    return request.body
  }

  let bytes = 0
  const chunks = []
  for await (const chunk of request) {
    bytes += chunk.length
    if (bytes > maxBodyBytes) throw new HttpError(413, 'Request body is too large.')
    chunks.push(chunk)
  }
  return parseJson(Buffer.concat(chunks).toString('utf8'))
}

function parseJson(contents) {
  try {
    return JSON.parse(contents)
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.')
  }
}

export function getHealth(request, response) {
  if (!allowMethod(request, response, 'GET')) return
  sendJson(response, 200, {
    status: 'ok',
    sheetSyncConfigured: Boolean(webhookUrl && webhookToken),
  })
}

export function getServices(request, response) {
  if (!allowMethod(request, response, 'GET')) return
  sendJson(response, 200, { services })
}

export function getService(request, response) {
  if (!allowMethod(request, response, 'GET')) return
  const slug = request.query?.slug
  const service = typeof slug === 'string' ? services.find((item) => item.slug === slug) : null
  if (!service) {
    sendJson(response, 404, { error: 'Service not found.' })
    return
  }
  sendJson(response, 200, { service })
}

export async function getPortfolioStatus(request, response) {
  if (!allowMethod(request, response, 'GET')) return

  try {
    const projects = await checkPortfolioAvailability()
    sendJson(response, 200, { projects }, {
      'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=30',
    })
  } catch (error) {
    handleError(response, error)
  }
}

export async function createLead(request, response) {
  if (!allowMethod(request, response, 'POST')) return

  try {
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
    const service = services.find((item) => item.slug === serviceSlug)
    if (!service) throw new HttpError(400, 'Choose a valid service.')
    const selections = validateSelections(body.selections, service)
    if (!webhookUrl || !webhookToken) {
      throw new HttpError(503, 'Lead submission is not configured. Please try again later.')
    }

    const lead = {
      id: randomUUID(),
      name,
      whatsapp,
      service: serviceSlug,
      budget,
      message,
      createdAt: new Date().toISOString(),
    }

    let responseBody
    try {
      const upstream = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createSheetLead(lead, service, selections, webhookToken)),
        signal: AbortSignal.timeout(15000),
      })
      const text = await upstream.text()
      try {
        responseBody = JSON.parse(text)
      } catch {
        throw new Error('Apps Script returned an invalid response.')
      }
      if (!upstream.ok || responseBody.ok !== true) {
        throw new Error(responseBody.error || `Apps Script returned HTTP ${upstream.status}.`)
      }
    } catch (error) {
      throw new SheetSyncError(error instanceof Error ? error.message : String(error))
    }

    sendJson(response, 201, {
      lead: { id: lead.id, createdAt: lead.createdAt },
      sheetSync: { status: 'synced' },
    })
  } catch (error) {
    handleError(response, error)
  }
}
