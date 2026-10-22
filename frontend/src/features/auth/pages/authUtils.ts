export function getErrorMessage(
  data: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (typeof data === 'object' && data !== null && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail

    if (typeof detail === 'string') {
      return detail
    }

    if (Array.isArray(detail)) {
      return detail
        .map((item) =>
          typeof item === 'object' && item !== null && 'msg' in item
            ? String((item as { msg: unknown }).msg)
            : String(item),
        )
        .join('. ')
    }
  }

  return fallback
}

export async function readResponse(response: Response): Promise<unknown> {
  return response.json().catch(() => null)
}