import { portfolioProjects } from './portfolio.js'

const requestTimeoutMs = 7000

export async function checkPortfolioAvailability(fetchImpl = fetch) {
  return Promise.all(portfolioProjects.map(async (project) => {
    try {
      const response = await fetchImpl(project.href, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(requestTimeoutMs),
      })
      const contentType = response.headers.get('content-type') || ''
      const available = response.ok && contentType.toLowerCase().includes('text/html')

      return {
        slug: project.slug,
        available,
        reason: available ? null : response.ok ? 'not_html' : `http_${response.status}`,
      }
    } catch (error) {
      return {
        slug: project.slug,
        available: false,
        reason: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'unreachable',
      }
    }
  }))
}
