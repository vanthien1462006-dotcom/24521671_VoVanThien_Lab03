import type { ErrorRequestHandler, RequestHandler } from 'express'
import { MulterError } from 'multer'
import { ZodError } from 'zod/v4'

const INVALID_REQUEST = { error: 'Invalid request' }
const INTERNAL_ERROR = { error: 'Internal error' }

function clientErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined
  }
  const status = (error as { status?: unknown }).status
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined
}

/** The last route: anything that reaches it is an unknown path. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found' })
}

/**
 * The single error middleware. Validation and upload errors are 400, errors the
 * body parser marks as client errors keep their status, and everything else is a
 * generic 500. Messages and stacks are never sent to the client.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }
  if (error instanceof ZodError || error instanceof MulterError) {
    res.status(400).json(INVALID_REQUEST)
    return
  }
  const status = clientErrorStatus(error)
  if (status !== undefined) {
    res.status(status).json(status === 413 ? { error: 'Payload too large' } : INVALID_REQUEST)
    return
  }
  console.error('Unhandled request error:', error instanceof Error ? error.name : typeof error)
  res.status(500).json(INTERNAL_ERROR)
}
