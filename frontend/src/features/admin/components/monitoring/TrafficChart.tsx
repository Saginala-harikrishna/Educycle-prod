import type { TrafficBucket } from '../../types/observability'

type Props = { buckets: TrafficBucket[] }

export default function TrafficChart({ buckets }: Props) {
  if (buckets.length === 0) {
    return <p className="monitoring-empty">No request records in this time range.</p>
  }

  const max = Math.max(1, ...buckets.map((bucket) => bucket.requests))
  const points = buckets.map((bucket, index) => {
    const x = buckets.length === 1 ? 50 : 8 + (index / (buckets.length - 1)) * 84
    const y = 82 - (bucket.requests / max) * 70
    return `${x},${y}`
  }).join(' ')

  return (
    <div className="monitoring-chart-wrap">
      <svg
        className="monitoring-traffic-chart"
        viewBox="0 0 100 90"
        role="img"
        aria-label={`Request traffic across ${buckets.length} UTC time buckets`}
        preserveAspectRatio="none"
      >
        {[12, 47, 82].map((y) => (
          <line key={y} x1="5" x2="95" y1={y} y2={y} className="chart-gridline" />
        ))}
        <polyline points={points} className="chart-request-line" />
        {buckets.map((bucket, index) => {
          const x = buckets.length === 1 ? 50 : 8 + (index / (buckets.length - 1)) * 84
          const y = 82 - (bucket.requests / max) * 70
          return <circle key={bucket.timestamp} cx={x} cy={y} r="1.7" className="chart-request-point" />
        })}
      </svg>
      <div className="monitoring-chart-legend">
        <span><i className="legend-request" /> Requests</span>
        <span>{buckets.length} buckets · UTC</span>
      </div>
    </div>
  )
}