const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export async function apiRequest(path, options) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: options?.body ? { 'Content-Type': 'application/json' } : {},
    ...options,
  })
  const responseText = await response.text()
  let data
  try {
    data = responseText ? JSON.parse(responseText) : {}
  } catch {
    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}. The server returned a non-JSON response.`)
    }
    throw new Error('The server returned an invalid response.')
  }

  if (!response.ok) {
    throw new Error(data.error || 'The request could not be completed.')
  }

  return data
}
