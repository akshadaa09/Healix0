import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { ZodError } from 'zod'
import { env } from '../config/env'

export class HttpError extends Error {
  status: number
  code?: string
  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, ...(err.code ? { code: err.code } : {}) })
    return
  }

  if (err instanceof ZodError) {
    const first = err.issues[0]
    res.status(400).json({
      error: first?.message || 'Validation failed.',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
    return
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'File exceeds the 10 MB limit.' })
      return
    }
    res.status(400).json({ error: err.message })
    return
  }

  if (err instanceof Error) {
    if (err.message.includes('Only PDF, PNG, and JPG')) {
      res.status(400).json({ error: err.message })
      return
    }
    if (!env.IS_PROD) {
      console.error('[API Error]', err)
    }
    res.status(500).json({ error: 'Something went wrong on the server. Please try again.' })
    return
  }

  res.status(500).json({ error: 'Unexpected server error.' })
}
