import assert from 'node:assert/strict'
import { test } from 'node:test'
import { portfolioProjects } from './portfolio.js'
import { checkPortfolioAvailability } from './portfolio-health.js'

function response(status, contentType = 'text/html; charset=utf-8') {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': contentType }),
  }
}

test('checks every portfolio URL with a bounded HEAD request', async () => {
  const requestedUrls = []
  const statuses = await checkPortfolioAvailability(async (url, options) => {
    requestedUrls.push(url)
    assert.equal(options.method, 'HEAD')
    assert.equal(options.redirect, 'manual')
    return response(200)
  })

  assert.deepEqual(requestedUrls, portfolioProjects.map((project) => project.href))
  assert.equal(statuses.length, portfolioProjects.length)
  assert.ok(statuses.every((project) => project.available))
})

test('marks non-success and non-HTML portfolio responses unavailable', async () => {
  const statuses = await checkPortfolioAvailability(async (url) => (
    url.includes('exam-saarthi') ? response(503) : response(200, 'application/json')
  ))

  assert.ok(statuses.every((project) => !project.available))
  assert.deepEqual(statuses.map((project) => project.reason), ['not_html', 'http_503'])
})

test('marks an unreachable portfolio site unavailable without failing the whole check', async () => {
  const statuses = await checkPortfolioAvailability(async (url) => {
    if (url.includes('exam-saarthi')) throw new TypeError('Network unavailable')
    return response(200)
  })

  assert.deepEqual(statuses.map((project) => project.available), [true, false])
  assert.equal(statuses[1].reason, 'unreachable')
})
