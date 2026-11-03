import type { ObservabilityMeta } from '../../types/observability'

type Props = {
  meta?: ObservabilityMeta
  loading?: boolean
  error?: string
}

export default function ObservabilityNotice({ meta, loading, error }: Props) {
  if (loading) {
    return <p className="monitoring-state" role="status">Loading observability data...</p>
  }
  if (error) {
    return <p className="monitoring-state is-error" role="alert">{error}</p>
  }
  if (meta && !meta.available) {
    return (
      <section className="monitoring-unavailable" role="status">
        <strong>Cloud Logging data unavailable</strong>
        <p>
          {meta.unavailable_reason === 'permission_denied'
            ? 'The backend runtime identity needs Cloud Logging read access.'
            : 'Configure the Cloud Run service and project identity to query production logs.'}
        </p>
      </section>
    )
  }
  if (meta?.partial) {
    return (
      <p className="monitoring-partial" role="status">
        {meta.unavailable_reason === 'timing_spans_unavailable'
          ? 'Timing spans are unavailable. Operation timing metrics are incomplete.'
          : 'Partial sample: aggregate queries are capped. Counts and percentiles cover only the returned sample.'}
      </p>
    )
  }
  return null
}