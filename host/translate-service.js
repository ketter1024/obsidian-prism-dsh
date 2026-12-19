import { isIP } from 'node:net'

const TRANSLATE_PATH = '/api/obsidian-prism/translate'
const DIAGNOSE_PATH = '/api/obsidian-prism/translate/diagnose'
const MAX_TEXT_LENGTH = 24000
const REQUEST_TIMEOUT_MS = 25000

const BLOCKED_PORTS = new Set([21, 22, 23, 25, 110, 143, 445, 3306, 3389, 5432, 6379, 27017])

function json(status, body) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

export function isLocalHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host === '::1' || host.endsWith('.local')) return true
  if (host.startsWith('127.')) return true
  if (/^10\./.test(host)) return true
  if (/^192\.168\./.test(host)) return true
  const match172 = host.match(/^172\.(\d+)\./)
  if (match172 && Number(match172[1]) >= 16 && Number(match172[1]) <= 31) return true
  return false
}

function isBlockedMetadataHost(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) return true
  if (host === '0.0.0.0' || host === '::') return true
  if (host === '169.254.169.254' || host === '100.100.100.200' || host === 'metadata.google.internal' || host === 'metadata.goog') return true
  if (host.startsWith('169.254.')) return true
  if (host.startsWith('fe80:') || host.startsWith('fd00:ec2:')) return true
  if (isIP(host) === 6 && host.includes('169.254.')) return true
  return false
}

/** Validate user-configured OpenAI-compatible translation endpoint against SSRF and unsafe ports. */
export function validateTargetUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, error: 'Missing endpoint URL' }
  }
  let parsed
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    return { ok: false, error: 'Invalid endpoint URL' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: `Unsupported protocol: ${parsed.protocol}` }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Credentials in URL are not permitted' }
  }
  if (isBlockedMetadataHost(parsed.hostname)) {
    return { ok: false, error: `Blocked host: ${parsed.hostname}` }
  }
  if (parsed.port) {
    const port = Number(parsed.port)
    if (!Number.isInteger(port) || port < 1 || port > 65535 || BLOCKED_PORTS.has(port)) {
      return { ok: false, error: `Blocked port: ${parsed.port}` }
    }
  }
  return { ok: true, url: parsed }
}

/** Preserve custom relay URL paths without blindly forcing /v1. */
export function resolveChatCompletionsUrl(rawBase) {
  const cleaned = String(rawBase || '').trim().replace(/\/+$/, '')
  if (/\/chat\/completions$/i.test(cleaned)) return cleaned
  return `${cleaned}/chat/completions`
}

function langCodeForGoogle(targetLang) {
  const raw = String(targetLang || 'zh-CN').trim()
  if (raw.toLowerCase() === 'zh-cn' || raw === 'zh') return 'zh-CN'
  if (raw.toLowerCase() === 'zh-tw') return 'zh-TW'
  return raw
}

async function translateMachine(text, targetLang) {
  const start = Date.now()
  const tl = langCodeForGoogle(targetLang)
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    throw new Error(`Machine translation HTTP ${res.status}`)
  }
  const data = await res.json()
  const segments = Array.isArray(data?.[0]) ? data[0] : []
  const translated = segments.map(seg => (Array.isArray(seg) ? String(seg[0] ?? '') : '')).join('')
  return {
    ok: true,
    mode: 'machine',
    text: translated,
    detectedSource: typeof data?.[2] === 'string' ? data[2] : 'auto',
    latencyMs: Date.now() - start,
  }
}

async function translateOpenAI({ text, targetLang, endpoint, model, apiKey }) {
  const start = Date.now()
  const check = validateTargetUrl(endpoint)
  if (!check.ok) return { ok: false, status: 400, error: check.error, latencyMs: Date.now() - start }

  const targetUrl = resolveChatCompletionsUrl(check.url.toString())
  const local = isLocalHostname(check.url.hostname)
  const trimmedKey = typeof apiKey === 'string' ? apiKey.trim() : ''
  if (!trimmedKey && !local) {
    return { ok: false, status: 400, error: 'API key is required for non-local endpoints', latencyMs: Date.now() - start }
  }

  const headers = { 'Content-Type': 'application/json' }
  if (trimmedKey) headers.Authorization = `Bearer ${trimmedKey}`

  const langLabel = langCodeForGoogle(targetLang) === 'zh-CN' ? 'Simplified Chinese'
    : langCodeForGoogle(targetLang) === 'zh-TW' ? 'Traditional Chinese'
      : langCodeForGoogle(targetLang) === 'ja' ? 'Japanese'
        : langCodeForGoogle(targetLang) === 'ko' ? 'Korean'
          : 'English'

  const body = {
    model: String(model || 'gpt-4o-mini').trim(),
    temperature: 0.1,
    stream: false,
    messages: [
      {
        role: 'system',
        content: `Translate the following reasoning text into ${langLabel}. Preserve code snippets, file paths, identifiers, and line numbers verbatim. Output only the translation.`,
      },
      { role: 'user', content: text },
    ],
  }

  const res = await fetch(targetUrl, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers,
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    return {
      ok: false,
      status: res.status,
      error: `Upstream HTTP ${res.status}${errText ? `: ${errText.slice(0, 160)}` : ''}`,
      latencyMs: Date.now() - start,
    }
  }
  const data = await res.json()
  const content = data?.choices?.[0]?.message?.content
  if (typeof content !== 'string') {
    return { ok: false, status: 502, error: 'Invalid OpenAI response shape', latencyMs: Date.now() - start }
  }
  return {
    ok: true,
    mode: 'openai',
    text: content.trim(),
    latencyMs: Date.now() - start,
  }
}

export async function handleTranslateRequest(request) {
  let payload
  try {
    payload = await request.json()
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON body' })
  }
  const text = typeof payload?.text === 'string' ? payload.text : ''
  if (!text.trim()) return json(400, { ok: false, error: 'Empty text' })
  if (text.length > MAX_TEXT_LENGTH) return json(413, { ok: false, error: 'Text exceeds max length' })

  const mode = payload?.mode === 'openai' ? 'openai' : 'machine'
  const targetLang = payload?.targetLang || 'zh-CN'

  try {
    if (mode === 'openai') {
      const result = await translateOpenAI({
        text,
        targetLang,
        endpoint: payload?.endpoint,
        model: payload?.model,
        apiKey: payload?.apiKey,
      })
      return json(result.ok ? 200 : (result.status || 502), result)
    }
    const result = await translateMachine(text, targetLang)
    return json(200, result)
  } catch (error) {
    return json(502, {
      ok: false,
      mode,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

export async function handleDiagnoseRequest(request) {
  const start = Date.now()
  let payload
  try {
    payload = await request.json()
  } catch {
    return json(400, { ok: false, error: 'Invalid JSON body' })
  }
  const mode = payload?.mode === 'openai' ? 'openai' : 'machine'
  const targetLang = payload?.targetLang || 'zh-CN'

  if (mode === 'machine') {
    const endpoint = 'https://translate.googleapis.com/translate_a/single'
    try {
      const probe = await translateMachine('Hello prism', targetLang)
      return json(200, {
        ok: true,
        mode,
        endpoint,
        reachable: true,
        status: 200,
        latencyMs: probe.latencyMs,
        sample: probe.text,
      })
    } catch (error) {
      return json(200, {
        ok: false,
        mode,
        endpoint,
        reachable: false,
        status: 0,
        latencyMs: Date.now() - start,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  const check = validateTargetUrl(payload?.endpoint)
  if (!check.ok) {
    return json(200, {
      ok: false,
      mode,
      endpoint: String(payload?.endpoint || ''),
      reachable: false,
      status: 0,
      latencyMs: Date.now() - start,
      error: check.error,
    })
  }
  const resolved = resolveChatCompletionsUrl(check.url.toString())
  try {
    const result = await translateOpenAI({
      text: 'Hello',
      targetLang,
      endpoint: check.url.toString(),
      model: payload?.model,
      apiKey: payload?.apiKey,
    })
    return json(200, {
      ok: result.ok,
      mode,
      endpoint: resolved,
      reachable: Boolean(result.ok || (result.status && result.status > 0)),
      status: result.ok ? 200 : (result.status || 0),
      latencyMs: result.latencyMs,
      ...(result.ok ? { sample: result.text } : { error: result.error }),
    })
  } catch (error) {
    return json(200, {
      ok: false,
      mode,
      endpoint: resolved,
      reachable: false,
      status: 0,
      latencyMs: Date.now() - start,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

export function registerTranslateService(ctx) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: TRANSLATE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleTranslateRequest(request),
  }))
  ctx.effect(() => ctx.connection.fetch.register({
    path: DIAGNOSE_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleDiagnoseRequest(request),
  }))
}
