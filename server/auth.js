import crypto from 'node:crypto'
import { sql } from './db.js'

/* 비밀번호는 scrypt로 바꿔 저장하고, 로그인은 HttpOnly 쿠키(vsid)로 유지합니다. */
export async function hash(pw) {
  const salt = crypto.randomBytes(16)
  const key = crypto.scryptSync(pw, salt, 32)
  return `s1$${salt.toString('hex')}$${key.toString('hex')}`
}
export async function verify(pw, stored) {
  const [v, salt, key] = String(stored || '').split('$')
  if (v !== 's1' || !salt || !key) return false
  const got = crypto.scryptSync(pw, Buffer.from(salt, 'hex'), 32)
  return crypto.timingSafeEqual(got, Buffer.from(key, 'hex'))
}

const DAYS = Number(process.env.SESSION_DAYS || 14)
const SECURE = process.env.COOKIE_SECURE === 'true' ? '; Secure' : ''
const ins = sql.prepare('INSERT INTO sessions (token, uid, exp) VALUES (?, ?, ?)')
const sel = sql.prepare('SELECT uid, exp FROM sessions WHERE token = ?')
const delTok = sql.prepare('DELETE FROM sessions WHERE token = ?')
const delOld = sql.prepare('DELETE FROM sessions WHERE exp < ?')
const delUser = sql.prepare('DELETE FROM sessions WHERE uid = ?')

function cookieToken(req) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)vsid=([a-f0-9]{64})/)
  return m ? m[1] : ''
}

export function startSession(res, uid) {
  delOld.run(Date.now())
  const token = crypto.randomBytes(32).toString('hex')
  ins.run(token, uid, Date.now() + DAYS * 86400e3)
  res.setHeader('Set-Cookie', `vsid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${SECURE}`)
}
export function endSession(req, res) {
  const t = cookieToken(req)
  if (t) delTok.run(t)
  res.setHeader('Set-Cookie', `vsid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${SECURE}`)
}
export function endUserSessions(uid) { delUser.run(uid) }
export function sessionUid(req) {
  const t = cookieToken(req)
  if (!t) return null
  const r = sel.get(t)
  if (!r || r.exp < Date.now()) return null
  return r.uid
}

// 같은 아이디로 비밀번호를 계속 틀리면 10분 잠급니다.
const fails = new Map()
export function locked(id) {
  const f = fails.get(id)
  return f && f.n >= 5 && Date.now() - f.at < 10 * 60e3
}
export function noteFail(id) {
  const f = fails.get(id) || { n: 0, at: 0 }
  fails.set(id, { n: Date.now() - f.at > 10 * 60e3 ? 1 : f.n + 1, at: Date.now() })
}
export function clearFail(id) { fails.delete(id) }
