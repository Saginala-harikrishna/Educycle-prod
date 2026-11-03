const API_BASE_URL = import.meta.env.DEV
  ? '/api'
  : import.meta.env.VITE_API_BASE_URL

export function getResponseRequestId(response: Response) {
  return response.headers.get('X-Request-ID')
}

export function apiFetch(path: string, init: RequestInit = {}) {
  return fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...init,
  }).then((response) => {
    if (import.meta.env.DEV && response.status >= 500) {
      console.warn('EduCycle API server error', {
        status: response.status,
        requestId: getResponseRequestId(response),
      })
    }
    return response
  })
}