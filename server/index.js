import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { store, sql, FILE_DIR, DATA_DIR } from './db.js'
import { hash, verify, startSession, endSession, endUserSessions, sessionUid, locked, noteFail, clearFail } from './auth.js'
import { createCore, ApiError, publicUser } from '../src/core/core.js'

/* GHU 바이탈 학교 서버: 화면(dist)과 저장 API를 한 주소에서 함께 내보냅니다.
   AI 토큰은 쓰지 않습니다. AI는 구성원이 프롬프트를 복사해 각자 쓰는 AI에 붙여 넣습니다. */
const ROOT = path.dirname(fileURLToPath(import.meta.url))
loadEnv(path.join(ROOT, '..', '.env'))

const PORT = Number(process.env.PORT || 8787)
const HOST = process.env.HOST || '0.0.0.0'
const DIST = path.resolve(process.env.DIST_DIR || path.join(ROOT, '..', 'dist'))
const MAX_FILE = Number(process.env.MAX_FILE_MB || 20) * 1024 * 1024
const core = createCore({ store, hash, verify, adminIds: (process.env.ADMIN_IDS || '24032').split(',').map(s => s.trim()).filter(Boolean) })

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function readRaw(req, limit) {
  const chunks = []
  let n = 0
  for await (const c of req) {
    n += c.length
    if (n > limit) throw new ApiError(413, '요청이 너무 큽니다.')
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}
const readJson = async req => JSON.parse((await readRaw(req, 8 * 1024 * 1024)).toString('utf8') || '{}')

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' }

function serveStatic(req, res, pathname) {
  let file = path.join(DIST, decodeURIComponent(pathname))
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end() }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html')
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('dist 폴더가 없습니다. npm run build를 먼저 실행해 주세요.') }
  const ext = path.extname(file).toLowerCase()
  const cache = file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache'
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': cache })
  fs.createReadStream(file).pipe(res)
}

// 파일함: 본인 파일만 올리고 받고 지웁니다.
const fileQ = {
  list: sql.prepare('SELECT id, name, size, mime, at FROM files WHERE uid = ? ORDER BY at DESC'),
  one: sql.prepare('SELECT * FROM files WHERE id = ?'),
  add: sql.prepare('INSERT INTO files (id, uid, name, size, mime, at) VALUES (?, ?, ?, ?, ?, ?)'),
  del: sql.prepare('DELETE FROM files WHERE id = ?'),
}
async function handleFiles(req, res, me, id) {
  if (!id && req.method === 'GET') return json(res, 200, fileQ.list.all(me.id))
  if (!id && req.method === 'POST') {
    const name = decodeURIComponent(String(req.headers['x-file-name'] || 'file')).replace(/[\\/]/g, '_').slice(0, 200)
    const buf = await readRaw(req, MAX_FILE)
    const fid = crypto.randomBytes(12).toString('hex')
    fs.writeFileSync(path.join(FILE_DIR, fid), buf)
    fileQ.add.run(fid, me.id, name, buf.length, String(req.headers['content-type'] || ''), new Date().toISOString())
    return json(res, 200, { id: fid, name, size: buf.length })
  }
  const f = fileQ.one.get(id)
  if (!f || f.uid !== me.id) return json(res, 404, { error: '없는 파일입니다.' })
  if (req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': f.mime || 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}` })
    return fs.createReadStream(path.join(FILE_DIR, f.id)).pipe(res)
  }
  if (req.method === 'DELETE') {
    fs.rmSync(path.join(FILE_DIR, f.id), { force: true })
    fileQ.del.run(f.id)
    return json(res, 200, { ok: true })
  }
  json(res, 405, { error: '허용되지 않는 요청입니다.' })
}

async function currentUser(req) {
  const uid = sessionUid(req)
  if (!uid) return null
  const u = await store.get('users', uid)
  return u && !u.disabled ? publicUser(u) : null
}

async function handleApi(req, res, url) {
  const p = url.pathname.slice(4) // '/api' 뒤
  if (p === '/health') return json(res, 200, { ok: true, server: 'ghu-vital', storage: 'sqlite' })

  if (p === '/auth/signup' && req.method === 'POST') {
    const u = await core.signup(await readJson(req))
    startSession(res, u.id)
    return json(res, 200, u)
  }
  if (p === '/auth/login' && req.method === 'POST') {
    const b = await readJson(req)
    const id = String(b.id || '').trim()
    if (locked(id)) return json(res, 429, { error: '비밀번호를 여러 번 틀려 10분 동안 로그인할 수 없습니다.' })
    try {
      const u = await core.login(b)
      clearFail(id)
      startSession(res, u.id)
      return json(res, 200, u)
    } catch (e) { noteFail(id); throw e }
  }
  if (p === '/auth/logout' && req.method === 'POST') { endSession(req, res); return json(res, 200, { ok: true }) }

  const me = await currentUser(req)
  if (p.startsWith('/files')) {
    if (!me) return json(res, 401, { error: '로그인이 필요합니다.' })
    return handleFiles(req, res, me, p.split('/')[2])
  }
  const body = req.method === 'GET' || req.method === 'DELETE' ? Object.fromEntries(url.searchParams) : await readJson(req)
  if (req.method === 'DELETE' && req.headers['content-type']?.includes('json')) Object.assign(body, await readJson(req).catch(() => ({})))
  const out = await core.handle(req.method, p, body, me)
  // 관리자가 계정을 중지하거나 비밀번호를 초기화하면 그 사람의 로그인을 끊습니다.
  if (me && (/^\/admin\/users\/[^/]+\/reset$/.test(p) || (/^\/admin\/users\/[^/]+$/.test(p) && body.disabled))) endUserSessions(decodeURIComponent(p.split('/')[3]))
  return json(res, 200, out === undefined ? { ok: true } : out)
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  try {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url)
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: '허용되지 않는 요청입니다.' })
    serveStatic(req, res, url.pathname)
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500
    if (status === 500) console.error(e)
    if (!res.headersSent) json(res, status, { error: status === 500 ? '서버 오류가 났습니다. 잠시 뒤 다시 시도해 주세요.' : e.message })
    else res.end()
  }
})

server.listen(PORT, HOST, () => console.log(`GHU 바이탈 서버: http://${HOST}:${PORT}  (데이터: ${DATA_DIR})`))
