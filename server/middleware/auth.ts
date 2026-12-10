import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env'
import { User } from '../models/User'

export interface AuthUser {
  id: string
  email: string
  name: string
  role: 'user' | 'admin'
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export function signAuthToken(user: { id: string; email: string; role: 'user' | 'admin' }, remember = true): string {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: remember ? env.JWT_EXPIRES_IN : '12h' } as jwt.SignOptions,
  )
}

export function setAuthCookie(res: Response, token: string, remember = true): void {
  res.cookie('healix_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
    path: '/',
    ...(remember ? { maxAge: 7 * 24 * 60 * 60 * 1000 } : {}),
  })
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie('healix_token', { path: '/' })
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const cookieToken = req.cookies?.healix_token as string | undefined
    const token = bearer || cookieToken

    if (!token) {
      res.status(401).json({ error: 'Authentication required. Please log in.' })
      return
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as { sub?: string; email?: string; role?: 'user' | 'admin' }
    if (!decoded.sub) {
      res.status(401).json({ error: 'Invalid authentication token.' })
      return
    }

    const user = await User.findById(decoded.sub).select('_id email name role').lean()
    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' })
      return
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    }
    next()
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please log in again.' })
  }
}

export function requireRole(...roles: Array<'user' | 'admin'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' })
      return
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' })
      return
    }
    next()
  }
}
