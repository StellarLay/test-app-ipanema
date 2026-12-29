export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** При повторной отправке одной заявки передаём тот же ключ идемпотентности. */
export const api = async <T>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> => {
  const headers = new Headers()
  if (body) headers.set('Content-Type', 'application/json')
  if (key) headers.set('Idempotency-Key', key)
  const response = await fetch('/api' + path, { method, headers, body: JSON.stringify(body) })
  const data = await response.json()
  if (!response.ok) throw new ApiError(response.status, data.message)
  return data
}
