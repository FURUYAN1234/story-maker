import { isProviderStop } from './apiErrorHelpers.js'
// Limit authenticated fetches to documented endpoints. Never follow redirects with credentials.
export async function providerRequest(url, options) {
  const endpoint = new URL(url)
  const google = options.headers['x-goog-api-key'] !== undefined
  const header = google ? options.headers['x-goog-api-key'] : options.headers.Authorization
  const secret = String(header ?? '').replace(/^Bearer /, '')
  const valid = google
    ? endpoint.origin === 'https://generativelanguage.googleapis.com'
      && /^\/v1beta\/models(?:\/[a-z0-9._-]+:(?:generateContent|streamGenerateContent))?$/i.test(endpoint.pathname)
      && (!endpoint.search || endpoint.search === '?alt=sse')
    : endpoint.origin === 'https://api.openai.com'
      && ['/v1/chat/completions','/v1/responses'].includes(endpoint.pathname) && !endpoint.search
  if (!valid || endpoint.username || endpoint.password || endpoint.hash) throw new Error('Invalid provider endpoint')
  const redact = message => secret ? String(message).replaceAll(secret, '[redacted]') : message
  try {
    const response = await fetch(url, {
      ...options, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer'
    })
    if (response.ok !== false) return response
    // Error bodies may quote a rejected credential. Clean them before any client sees them.
    const clean = async () => {
      const payload = typeof response.json === 'function' ? await response.json() : JSON.parse(await response.text())
      return JSON.parse(redact(JSON.stringify(payload)))
    }
    return { ok: false, status: response.status, statusText: redact(response.statusText || ''),
      json: clean, text: async () => JSON.stringify(await clean().catch(() => ({}))) }
  } catch (error) {
    // The caller's own timeout arrives here as the abort reason.
    if (isProviderStop(error)) throw error
    if (error?.name === 'AbortError') throw new DOMException('Aborted', 'AbortError')
    throw new Error(redact(error?.message || 'Network error'))
  }
}
