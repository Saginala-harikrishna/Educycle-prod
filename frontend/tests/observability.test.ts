import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer, type ViteDevServer } from 'vite'

let viteServer: ViteDevServer
let ObservabilityNotice: React.ComponentType<Record<string, unknown>>
let TrafficChart: React.ComponentType<Record<string, unknown>>
let RequestTable: React.ComponentType<Record<string, unknown>>
let formatUtc: (value: string) => string
let adminApi: typeof import('../src/features/admin/services/adminApi.ts').adminApi

before(async () => {
  viteServer = await createServer({
    configFile: 'vite.config.ts',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  const notice = await viteServer.ssrLoadModule(
    '/src/features/admin/components/monitoring/ObservabilityNotice.tsx',
  )
  const chart = await viteServer.ssrLoadModule(
    '/src/features/admin/components/monitoring/TrafficChart.tsx',
  )
  const table = await viteServer.ssrLoadModule(
    '/src/features/admin/components/monitoring/RequestTable.tsx',
  )
  const formatters = await viteServer.ssrLoadModule(
    '/src/features/admin/components/monitoring/formatters.ts',
  )
  ObservabilityNotice = notice.default
  TrafficChart = chart.default
  RequestTable = table.default
  formatUtc = formatters.formatUtc
  const adminApiModule = await viteServer.ssrLoadModule(
    '/src/features/admin/services/adminApi.ts',
  )
  adminApi = adminApiModule.adminApi
})

after(async () => {
  await viteServer.close()
})

test('unavailable Cloud Logging state does not present missing metrics as zero', () => {
  const markup = renderToStaticMarkup(
    React.createElement(ObservabilityNotice, {
      meta: {
        source: 'cloud_logging',
        available: false,
        partial: false,
        unavailable_reason: 'permission_denied',
        window_start: null,
        window_end: null,
      },
    }),
  )
  assert.match(markup, /Cloud Logging data unavailable/)
  assert.match(markup, /runtime identity needs Cloud Logging read access/)
  assert.doesNotMatch(markup, />0</)
})

test('partial samples are explicitly labeled', () => {
  const markup = renderToStaticMarkup(
    React.createElement(ObservabilityNotice, {
      meta: {
        source: 'cloud_logging',
        available: true,
        partial: true,
        unavailable_reason: null,
        window_start: null,
        window_end: null,
      },
    }),
  )
  assert.match(markup, /Partial sample/)
  assert.match(markup, /capped/)
})

test('traffic chart distinguishes empty data from actual request buckets', () => {
  const empty = renderToStaticMarkup(React.createElement(TrafficChart, { buckets: [] }))
  assert.match(empty, /No request records/)
  const markup = renderToStaticMarkup(
    React.createElement(TrafficChart, {
      buckets: [
        { timestamp: '2026-11-03T10:00:00Z', requests: 4, errors: 1 },
        { timestamp: '2026-11-03T10:05:00Z', requests: 9, errors: 0 },
      ],
    }),
  )
  assert.match(markup, /Request traffic across 2 UTC time buckets/)
  assert.match(markup, /class="chart-request-line"/)
})

test('request table renders sanitized request fields and UTC timestamps', () => {
  const markup = renderToStaticMarkup(
    React.createElement(RequestTable, {
      requests: [{
        request_id: '123e4567-e89b-42d3-a456-426614174000',
        timestamp: '2026-11-03T10:00:00Z',
        method: 'GET',
        endpoint: '/auth/me',
        status_code: 200,
        duration_ms: 600,
        error_category: null,
        slow: false,
      }],
      onSelect: () => undefined,
    }),
  )
  assert.match(markup, /123e4567-e89b-42d3-a456-426614174000/)
  assert.match(markup, /\/auth\/me/)
  assert.match(markup, /600 ms/)
  assert.equal(formatUtc('not-a-timestamp'), 'Unavailable')
  assert.match(formatUtc('2026-11-03T10:00:00Z'), /2026/)
})

test('request explorer filters and cursor use the existing credentialed admin API', async () => {
  const originalFetch = globalThis.fetch
  let url = ''
  let credentials: RequestCredentials | undefined
  globalThis.fetch = async (input, init) => {
    url = String(input)
    credentials = init?.credentials
    return new Response('{"items":[]}', { status: 200 })
  }
  try {
    await adminApi.getObservabilityRequests(
      15,
      25,
      {
        method: 'POST',
        endpoint: '/auth/login',
        status_code: 500,
        request_id: '123e4567-e89b-42d3-a456-426614174000',
      },
      'opaque-cursor',
    )
  } finally {
    globalThis.fetch = originalFetch
  }

  const parsed = new URL(url, 'http://localhost')
  assert.equal(parsed.pathname, '/api/admin/observability/requests')
  assert.equal(parsed.searchParams.get('method'), 'POST')
  assert.equal(parsed.searchParams.get('endpoint'), '/auth/login')
  assert.equal(parsed.searchParams.get('status_code'), '500')
  assert.equal(parsed.searchParams.get('request_id'), '123e4567-e89b-42d3-a456-426614174000')
  assert.equal(parsed.searchParams.get('page_token'), 'opaque-cursor')
  assert.equal(credentials, 'include')
})