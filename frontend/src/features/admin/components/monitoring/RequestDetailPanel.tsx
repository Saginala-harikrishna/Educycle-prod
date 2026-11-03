import type { RequestDetail } from '../../types/observability'
import { formatDuration, formatUtc } from './formatters'

type Props = { detail: RequestDetail; onClose: () => void }

export default function RequestDetailPanel({ detail, onClose }: Props) {
  if (!detail.request) {
    return <section className="monitoring-detail"><p className="monitoring-empty">No matching request log was found in the selected lookback.</p></section>
  }

  const request = detail.request
  return (
    <section className="monitoring-detail" aria-label="Request details">
      <div className="monitoring-detail-heading">
        <div><p className="admin-page-eyebrow">REQUEST DETAIL</p><h3>{request.method} {request.endpoint}</h3></div>
        <button className="admin-button is-secondary" type="button" onClick={onClose} aria-label="Close request detail">Close</button>
      </div>
      <dl className="monitoring-detail-grid">
        <div><dt>Request ID</dt><dd>{request.request_id}</dd></div>
        <div><dt>Timestamp</dt><dd>{formatUtc(request.timestamp)} UTC</dd></div>
        <div><dt>Response status</dt><dd>{request.status_code}</dd></div>
        <div><dt>Total duration</dt><dd>{formatDuration(request.duration_ms)}</dd></div>
      </dl>
      <div className="monitoring-detail-columns">
        <div>
          <h4>Internal timing spans <small>Durations are independent and not additive.</small></h4>
          {detail.spans.length === 0 ? <p className="monitoring-empty">No stage spans recorded.</p> : (
            <ul className="monitoring-span-list">
              {detail.spans.map((span, index) => <li key={`${span.stage}-${span.timestamp}-${index}`}><span>{span.stage}</span><strong>{formatDuration(span.duration_ms)}</strong></li>)}
            </ul>
          )}
        </div>
        <div>
          <h4>Database events</h4>
          {detail.database_events.length === 0 ? <p className="monitoring-empty">No correlated database events.</p> : (
            <ul className="monitoring-span-list">
              {detail.database_events.map((event, index) => <li key={`${event.event}-${event.timestamp}-${index}`}><span>{event.query_name ?? event.error_category ?? event.event}</span><strong>{formatDuration(event.duration_ms)}</strong></li>)}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}