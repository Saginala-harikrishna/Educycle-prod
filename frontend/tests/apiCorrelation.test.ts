import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer, type ViteDevServer } from 'vite'

let viteServer: ViteDevServer
let apiModule: typeof import('../src/lib/api.ts')
const originalFetch = globalThis.fetch

before(async () => {
  viteServer = await createServer({
    configFile: 'vite.config.ts',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  apiModule = await viteServer.ssrLoadModule('/src/lib/api.ts')
})

after(async () => {
  globalThis.fetch = originalFetch
  await viteServer.close()
})

test('extracts response request IDs and supports responses without the header', () => {
  const withId = new Response(null, {
    headers: { 'X-Request-ID': '123e4567-e89b-42d3-a456-426614174000' },
  })
  const withoutId = new Response(null)

  assert.equal(
    apiModule.getResponseRequestId(withId),
    '123e4567-e89b-42d3-a456-426614174000',
  )
  assert.equal(apiModule.getResponseRequestId(withoutId), null)
})

test('apiFetch preserves response and credential behavior with or without correlation', async () => {
  let requestInit: RequestInit | undefined
  globalThis.fetch = async (_input, init) => {
    requestInit = init
    return new Response('{"detail":"unauthorized"}', { status: 401 })
  }

  const response = await apiModule.apiFetch('/auth/me')

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { detail: 'unauthorized' })
  assert.equal(requestInit?.credentials, 'include')
  assert.equal(apiModule.getResponseRequestId(response), null)
})

test('development server diagnostics include only status and request ID on server errors', async () => {
  const warnings: unknown[][] = []
  const originalWarn = console.warn
  globalThis.fetch = async () =>
    new Response('private response body', {
      status: 500,
      headers: { 'X-Request-ID': '123e4567-e89b-42d3-a456-426614174000' },
    })
  console.warn = (...args: unknown[]) => warnings.push(args)
  try {
    const response = await apiModule.apiFetch('/search?term=private-search-term', {
      method: 'POST',
      body: 'private-form-value',
    })
    assert.equal(response.status, 500)
  } finally {
    console.warn = originalWarn
  }

  assert.equal(warnings.length, 1)
  assert.deepEqual(warnings[0], [
    'EduCycle API server error',
    {
      status: 500,
      requestId: '123e4567-e89b-42d3-a456-426614174000',
    },
  ])
  assert.doesNotMatch(JSON.stringify(warnings), /private-search-term|private-form-value|private response body/)
})

test('expected client errors do not produce development server-error diagnostics', async () => {
  const warnings: unknown[][] = []
  const originalWarn = console.warn
  globalThis.fetch = async () => new Response('validation error', { status: 422 })
  console.warn = (...args: unknown[]) => warnings.push(args)
  try {
    await apiModule.apiFetch('/listings')
  } finally {
    console.warn = originalWarn
  }

  assert.deepEqual(warnings, [])
})