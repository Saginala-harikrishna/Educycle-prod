import { useState, type FormEvent } from 'react'
import AdminPageHeader from '../../components/AdminPageHeader'
import ObservabilityNotice from '../../components/monitoring/ObservabilityNotice'
import RequestDetailPanel from '../../components/monitoring/RequestDetailPanel'
import RequestTable from '../../components/monitoring/RequestTable'
import TrafficChart from '../../components/monitoring/TrafficChart'
import { formatDuration, formatUtc } from '../../components/monitoring/formatters'
import { useAdminObservability, type MonitoringSection } from '../../hooks/monitoring/useAdminObservability'
import type { RequestFilters, RequestRecord } from '../../types/observability'
import './MonitoringPage.css'

const sections: { id: MonitoringSection; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'requests', label: 'Requests' },
  { id: 'performance', label: 'Performance' },
  { id: 'errors', label: 'Errors' },
  { id: 'database', label: 'Database' },
]

function Metric({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return <article className="monitoring-metric"><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</article>
}

function valueOrUnavailable(value: number | null | undefined, suffix = ''): string {
  return value === null || value === undefined ? 'Unavailable' : `${value.toLocaleString()}${suffix}`
}

function statusLabel(status: number): string {
  if (status < 300) return 'Success'
  if (status < 400) return 'Redirect'
  if (status < 500) return 'Client error'
  return 'Server error'
}

export default function AdminMonitoringPage() {
  const [section, setSection] = useState<MonitoringSection>('overview')
  const [minutes, setMinutes] = useState(60)
  const [draftFilters, setDraftFilters] = useState({ method: '', endpoint: '', status_code: '', request_id: '' })
  const [filters, setFilters] = useState<RequestFilters>({})
  const [pageToken, setPageToken] = useState<string>()
  const [previousTokens, setPreviousTokens] = useState<(string | undefined)[]>([])
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const data = useAdminObservability(section, minutes, filters, pageToken, selectedRequestId)
  const overview = data.overview.data
  const requests = data.requests.data
  const detail = data.detail.data
  const performance = data.performance.data
  const errors = data.errors.data
  const database = data.database.data

  function changeRange(value: number) {
    setMinutes(value)
    setPageToken(undefined)
    setPreviousTokens([])
    setSelectedRequestId(null)
  }

  function submitFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const statusCode = draftFilters.status_code ? Number(draftFilters.status_code) : undefined
    setFilters({
      method: draftFilters.method || undefined,
      endpoint: draftFilters.endpoint.trim() || undefined,
      status_code: statusCode,
      request_id: draftFilters.request_id.trim() || undefined,
    })
    setPageToken(undefined)
    setPreviousTokens([])
    setSelectedRequestId(null)
  }

  function nextPage() {
    if (!requests?.next_page_token) return
    setPreviousTokens((current) => [...current, pageToken])
    setPageToken(requests.next_page_token)
  }

  function previousPage() {
    const previous = previousTokens.at(-1)
    setPreviousTokens((current) => current.slice(0, -1))
    setPageToken(previous)
  }

  function selectRequest(request: RequestRecord) {
    setSelectedRequestId(request.request_id)
  }

  const activeQuery = section === 'requests' ? data.requests : section === 'performance' ? data.performance : section === 'errors' ? data.errors : section === 'database' ? data.database : data.overview
  const activeMeta = section === 'requests' ? requests : section === 'performance' ? performance : section === 'errors' ? errors : section === 'database' ? database : overview
  const activeError = activeQuery.error instanceof Error ? activeQuery.error.message : ''

  return (
    <div className="admin-monitoring-page">
      <AdminPageHeader
        eyebrow="OPERATIONS"
        title="Monitoring"
        description="Request health and backend timings from Cloud Run logs. All timestamps are UTC."
        actions={
          <label className="monitoring-range-control">
            <span>Window</span>
            <select value={minutes} onChange={(event) => changeRange(Number(event.target.value))} aria-label="Monitoring time range">
              <option value={15}>Last 15 minutes</option>
              <option value={60}>Last hour</option>
              <option value={360}>Last 6 hours</option>
              <option value={1440}>Last 24 hours</option>
            </select>
          </label>
        }
      />

      <nav className="monitoring-tabs" aria-label="Monitoring sections">
        {sections.map((item) => (
          <button key={item.id} type="button" className={section === item.id ? 'is-active' : ''} aria-current={section === item.id ? 'page' : undefined} onClick={() => setSection(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>

      <ObservabilityNotice loading={activeQuery.isLoading} error={activeError} meta={activeMeta} />

      {section === 'overview' && (
        <>
          <section className="monitoring-metrics-grid" aria-label="Request overview">
            <Metric label="Total requests" value={valueOrUnavailable(overview?.request_count)} note={overview?.partial ? 'Observed sample' : 'Selected UTC window'} />
            <Metric label="Successful" value={valueOrUnavailable(overview?.successful_count)} note="2xx and 3xx" />
            <Metric label="Failed" value={valueOrUnavailable(overview?.failed_count)} note="4xx and 5xx" />
            <Metric label="Average response" value={formatDuration(overview?.latency.average_ms)} note="From request log events" />
            <Metric label="p50 latency" value={formatDuration(overview?.latency.p50_ms)} />
            <Metric label="p95 latency" value={formatDuration(overview?.latency.p95_ms)} />
            <Metric label="p99 latency" value={formatDuration(overview?.latency.p99_ms)} />
            <Metric label="Slow requests" value={valueOrUnavailable(overview?.slow_request_count)} note="At or above configured threshold" />
          </section>
          {overview?.available && (
            <>
              <section className="monitoring-overview-grid">
                <article className="monitoring-panel">
                  <div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">TRAFFIC</p><h2>Requests over time</h2></div><span>UTC</span></div>
                  <TrafficChart buckets={overview.traffic} />
                </article>
                <article className="monitoring-panel">
                  <div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">RESPONSES</p><h2>Status distribution</h2></div></div>
                  {overview.status_distribution.length === 0 ? <p className="monitoring-empty">No response statuses recorded.</p> : (
                    <div className="monitoring-status-list">
                      {overview.status_distribution.map((item) => {
                        const max = Math.max(1, ...overview.status_distribution.map((entry) => entry.count))
                        return <div key={item.status_code} className="monitoring-status-row"><span className={`monitoring-status status-${Math.floor(item.status_code / 100)}xx`}>{item.status_code}</span><div className="monitoring-bar-track"><i style={{ width: `${(item.count / max) * 100}%` }} /></div><strong>{item.count}</strong><small>{statusLabel(item.status_code)}</small></div>
                      })}
                    </div>
                  )}
                </article>
              </section>
              <section className="monitoring-panel">
                <div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">LATEST</p><h2>Recent requests</h2></div><button className="monitoring-link-button" type="button" onClick={() => setSection('requests')}>Open explorer</button></div>
                <RequestTable requests={overview.recent_requests} selectedId={selectedRequestId} onSelect={selectRequest} />
              </section>
              {selectedRequestId && detail && <RequestDetailPanel detail={detail} onClose={() => setSelectedRequestId(null)} />}
              {selectedRequestId && data.detail.isLoading && <p className="monitoring-state" role="status">Loading request details...</p>}
              {selectedRequestId && data.detail.error && <p className="monitoring-state is-error" role="alert">Unable to load request details.</p>}
            </>
          )}
        </>
      )}

      {section === 'requests' && requests?.available && (
        <section className="monitoring-panel">
          <form className="monitoring-filter-form" onSubmit={submitFilters}>
            <label>Method<select value={draftFilters.method} onChange={(event) => setDraftFilters((current) => ({ ...current, method: event.target.value }))}><option value="">All methods</option>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => <option key={method}>{method}</option>)}</select></label>
            <label>Endpoint<input value={draftFilters.endpoint} onChange={(event) => setDraftFilters((current) => ({ ...current, endpoint: event.target.value }))} placeholder="/auth/login" maxLength={200} /></label>
            <label>Status<input inputMode="numeric" value={draftFilters.status_code} onChange={(event) => setDraftFilters((current) => ({ ...current, status_code: event.target.value }))} placeholder="500" /></label>
            <label>Request ID<input value={draftFilters.request_id} onChange={(event) => setDraftFilters((current) => ({ ...current, request_id: event.target.value }))} placeholder="UUID" /></label>
            <button className="admin-button is-primary" type="submit">Apply filters</button>
          </form>
          <RequestTable requests={requests.items} selectedId={selectedRequestId} onSelect={selectRequest} />
          <div className="monitoring-pagination"><span>{requests.items.length} records on this page{requests.partial ? ' · partial source data' : ''}</span><div><button className="admin-button is-secondary" type="button" onClick={previousPage} disabled={previousTokens.length === 0}>Previous</button><button className="admin-button is-secondary" type="button" onClick={nextPage} disabled={!requests.next_page_token}>Next</button></div></div>
          {selectedRequestId && data.detail.isLoading && <p className="monitoring-state" role="status">Loading request details...</p>}
          {selectedRequestId && detail && <RequestDetailPanel detail={detail} onClose={() => setSelectedRequestId(null)} />}
          {selectedRequestId && data.detail.error && <p className="monitoring-state is-error" role="alert">Unable to load request details.</p>}
        </section>
      )}

      {section === 'performance' && performance?.available && (
        <>
          <section className="monitoring-metrics-grid monitoring-latency-grid" aria-label="Latency percentiles">
            <Metric label="Average" value={formatDuration(performance.latency.average_ms)} />
            <Metric label="p50" value={formatDuration(performance.latency.p50_ms)} />
            <Metric label="p95" value={formatDuration(performance.latency.p95_ms)} />
            <Metric label="p99" value={formatDuration(performance.latency.p99_ms)} />
          </section>
          <section className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">HOT ENDPOINTS</p><h2>Slow endpoints</h2></div></div>
            {performance.slow_endpoints.length === 0 ? <p className="monitoring-empty">No slow endpoint records in this range.</p> : <div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>Endpoint</th><th>Requests</th><th>Average</th><th>p95</th><th>Maximum</th></tr></thead><tbody>{performance.slow_endpoints.map((endpoint) => <tr key={endpoint.endpoint}><td>{endpoint.endpoint}</td><td>{endpoint.request_count}</td><td>{formatDuration(endpoint.average_ms)}</td><td>{formatDuration(endpoint.p95_ms)}</td><td>{formatDuration(endpoint.max_ms)}</td></tr>)}</tbody></table></div>}
          </section>
          <section className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">INTERNAL SPANS</p><h2>Operation timings</h2><p>Each span is reported independently; nested durations are not summed.</p></div></div>
            {performance.operation_timings.length === 0 ? <p className="monitoring-empty">No stage timing events available.</p> : <div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>Stage</th><th>Count</th><th>Average</th><th>p95</th><th>Maximum</th></tr></thead><tbody>{performance.operation_timings.map((operation) => <tr key={operation.stage}><td>{operation.stage}</td><td>{operation.count}</td><td>{formatDuration(operation.average_ms)}</td><td>{formatDuration(operation.p95_ms)}</td><td>{formatDuration(operation.max_ms)}</td></tr>)}</tbody></table></div>}
          </section>
        </>
      )}

      {section === 'errors' && errors?.available && (
        <>
          <section className="monitoring-metrics-grid monitoring-error-summary"><Metric label="Failed requests" value={valueOrUnavailable(errors.error_count)} note="4xx and 5xx responses" /></section>
          <section className="monitoring-overview-grid">
            <article className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">AFFECTED</p><h2>Endpoints</h2></div></div>{errors.by_endpoint.length === 0 ? <p className="monitoring-empty">No failed endpoints.</p> : <ul className="monitoring-compact-list">{errors.by_endpoint.map((group) => <li key={group.endpoint}><span>{group.endpoint}</span><strong>{group.count}</strong></li>)}</ul>}</article>
            <article className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">STATUS</p><h2>Response codes</h2></div></div>{errors.by_status.length === 0 ? <p className="monitoring-empty">No failed responses.</p> : <ul className="monitoring-compact-list">{errors.by_status.map((group) => <li key={group.status_code}><span>{group.status_code} · {statusLabel(group.status_code!)}</span><strong>{group.count}</strong></li>)}</ul>}</article>
          </section>
          <section className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">SANITIZED EVENTS</p><h2>Recent errors</h2></div></div>{errors.items.length === 0 ? <p className="monitoring-empty">No error records in this range.</p> : <div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>Time (UTC)</th><th>Category</th><th>Status</th><th>Endpoint</th><th>Request ID</th></tr></thead><tbody>{errors.items.map((item, index) => <tr key={`${item.request_id}-${item.timestamp}-${index}`}><td>{formatUtc(item.timestamp)}</td><td>{item.error_category}</td><td>{item.status_code ?? 'Unavailable'}</td><td>{item.endpoint ?? 'Unavailable'}</td><td>{item.request_id ?? 'Unavailable'}</td></tr>)}</tbody></table></div>}</section>
        </>
      )}

      {section === 'database' && database?.available && (
        <>
          <section className="monitoring-metrics-grid monitoring-db-summary"><Metric label="Slow SQL events" value={valueOrUnavailable(database.slow_query_count)} note="Configured slow-query threshold" /><Metric label="Database errors" value={valueOrUnavailable(database.error_count)} note="Sanitized categories only" /></section>
          <section className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">DATABASE</p><h2>Operation timings</h2><p>Connection checkout spans are shown when available; SQL durations exclude result fetching.</p></div></div>{database.operation_timings.length === 0 ? <p className="monitoring-empty">No database operation spans recorded.</p> : <div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>Operation</th><th>Count</th><th>Average</th><th>p95</th><th>Maximum</th></tr></thead><tbody>{database.operation_timings.map((operation) => <tr key={operation.stage}><td>{operation.stage}</td><td>{operation.count}</td><td>{formatDuration(operation.average_ms)}</td><td>{formatDuration(operation.p95_ms)}</td><td>{formatDuration(operation.max_ms)}</td></tr>)}</tbody></table></div>}</section>
          <section className="monitoring-panel"><div className="monitoring-panel-heading"><div><p className="admin-page-eyebrow">SLOW SQL &amp; CONNECTIONS</p><h2>Database events</h2></div></div>{database.events.length === 0 ? <p className="monitoring-empty">No slow-query or connection events in this range.</p> : <div className="admin-table-scroll"><table className="admin-data-table"><thead><tr><th>Time (UTC)</th><th>Event</th><th>Query label</th><th>Duration</th><th>Error category</th><th>Pool</th></tr></thead><tbody>{database.events.map((event, index) => <tr key={`${event.event}-${event.timestamp}-${index}`}><td>{formatUtc(event.timestamp)}</td><td>{event.event}</td><td>{event.query_name ?? event.operation ?? 'Unavailable'}</td><td>{formatDuration(event.duration_ms)}</td><td>{event.error_category ?? 'Unavailable'}</td><td>{event.checked_out === null ? 'Unavailable' : `${event.checked_out}/${event.pool_size ?? '?'}`}</td></tr>)}</tbody></table></div>}</section>
        </>
      )}
    </div>
  )
}