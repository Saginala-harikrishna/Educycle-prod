export type ObservabilityMeta = {
  source: 'cloud_logging'
  available: boolean
  partial: boolean
  unavailable_reason: string | null
  window_start: string | null
  window_end: string | null
}

export type RequestRecord = {
  request_id: string
  timestamp: string
  method: string
  endpoint: string
  status_code: number
  duration_ms: number
  error_category: string | null
  slow: boolean
}

export type LatencySummary = {
  average_ms: number | null
  p50_ms: number | null
  p95_ms: number | null
  p99_ms: number | null
}

export type TrafficBucket = {
  timestamp: string
  requests: number
  errors: number
}

export type StatusCount = {
  status_code: number
  count: number
}

export type Overview = ObservabilityMeta & {
  request_count: number | null
  successful_count: number | null
  failed_count: number | null
  slow_request_count: number | null
  sampled_request_count: number | null
  latency: LatencySummary
  traffic: TrafficBucket[]
  status_distribution: StatusCount[]
  recent_requests: RequestRecord[]
}

export type RequestFilters = {
  method?: string
  endpoint?: string
  status_code?: number
  request_id?: string
}

export type RequestsPage = ObservabilityMeta & {
  items: RequestRecord[]
  page_size: number
  next_page_token: string | null
  filters: RequestFilters
}

export type TimingSpan = {
  timestamp: string
  stage: string
  duration_ms: number
}

export type DatabaseEvent = {
  timestamp: string
  request_id: string | null
  event: 'database_slow_query' | 'database_error' | 'database_connection_invalidated'
  operation: string | null
  query_name: string | null
  duration_ms: number | null
  error_category: string | null
  sqlstate: string | null
  pool_size: number | null
  checked_out: number | null
  overflow: number | null
}

export type RequestDetail = ObservabilityMeta & {
  request: RequestRecord | null
  spans: TimingSpan[]
  database_events: DatabaseEvent[]
}

export type EndpointLatency = {
  endpoint: string
  request_count: number
  average_ms: number
  p95_ms: number
  max_ms: number
}

export type OperationTiming = {
  stage: string
  count: number
  average_ms: number
  p95_ms: number
  max_ms: number
}

export type Performance = ObservabilityMeta & {
  sampled_request_count: number | null
  latency: LatencySummary
  slow_endpoints: EndpointLatency[]
  operation_timings: OperationTiming[]
}

export type ErrorGroup = {
  endpoint: string | null
  status_code: number | null
  error_category: string | null
  count: number
}

export type ErrorRecord = {
  timestamp: string
  request_id: string | null
  method: string | null
  endpoint: string | null
  status_code: number | null
  error_category: string
}

export type Errors = ObservabilityMeta & {
  error_count: number | null
  by_endpoint: ErrorGroup[]
  by_status: ErrorGroup[]
  items: ErrorRecord[]
}

export type DatabaseOverview = ObservabilityMeta & {
  slow_query_count: number | null
  error_count: number | null
  events: DatabaseEvent[]
  operation_timings: OperationTiming[]
}