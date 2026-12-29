export class ApiError extends Error {
  statusCode: number

  constructor(statusCode: number, message: string) {
    super(message)
    this.statusCode = statusCode
  }
}

export function requireRow<T>(row: T | undefined): T {
  if (!row) throw new ApiError(404, 'Запись не найдена')
  return row
}
