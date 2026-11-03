import type { RequestRecord } from '../../types/observability'
import { formatDuration, formatUtc } from './formatters'

type Props = {
  requests: RequestRecord[]
  selectedId?: string | null
  onSelect: (request: RequestRecord) => void
}

export default function RequestTable({ requests, selectedId, onSelect }: Props) {
  if (requests.length === 0) {
    return <p className="monitoring-empty">No request records match these filters.</p>
  }

  return (
    <div className="admin-table-scroll">
      <table className="admin-data-table monitoring-request-table">
        <thead>
          <tr>
            <th>Time (UTC)</th><th>Method</th><th>Endpoint</th><th>Status</th><th>Duration</th><th>Request ID</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.request_id} className={selectedId === request.request_id ? 'is-selected' : ''}>
              <td>{formatUtc(request.timestamp)}</td>
              <td><span className="monitoring-method">{request.method}</span></td>
              <td className="monitoring-route">{request.endpoint}</td>
              <td><span className={`monitoring-status status-${Math.floor(request.status_code / 100)}xx`}>{request.status_code}</span></td>
              <td>{formatDuration(request.duration_ms)}{request.slow && <span className="monitoring-slow-mark">Slow</span>}</td>
              <td>
                <button className="monitoring-id-button" type="button" onClick={() => onSelect(request)}>
                  {request.request_id}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}