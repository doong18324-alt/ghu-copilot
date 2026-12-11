import { createCore, ApiError } from '../core/core.js'

/* 저장 API 한 곳.
   학교 서버에서 열리면(/api/health 응답) 서버에 저장하고,
   서버 없이 열린 미리보기(GitHub Pages)에서는 같은 규칙을 이 브라우저 안에서 돌립니다. */

const API = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}api`
let mode = null // 'server' | 'local'

export async function detectMode() {
  if (mode) return mode
  try {
    const r = await fetch(`${API}/health`, { credentials: 'same-origin', cache: 'no-store' })
    const j = r.ok && r.headers.get('content-type')?.includes('json') ? await r.json() : null
    mode = j?.server === 'ghu-vital' ? 'server' : 'local'
  } catch { mode = 'local' }
  return mode
}
export const getMode = () => mode

/* ── 브라우저 미리보기용 저장소 ── */
const LP = 'ghu-vital-db:'
const localStore = {
  async get(coll, id) { try { return JSON.parse(localStorage.getItem(`${LP}${coll}:${id}`)) } catch { return null } },
  async put(coll, id, obj) { localStorage.setItem(`${LP}${coll}:${id}`, JSON.stringify(obj)) },
  async del(coll, id) { localStorage.removeItem(`${LP}${coll}:${id}`) },
  async list(coll, opt = {}) {
    const head = `${LP}${coll}:${opt.prefix || ''}`
    const out = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k.startsWith(head)) { try { out.push(JSON.parse(localStorage.getItem(k))) } catch { /* 깨진 값 */ } }
    }
    return out
  },
}
async function sha(pw, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw))
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}
const local = createCore({
  store: localStore,
  hash: async pw => { const s = Math.random().toString(36).slice(2); return `l1$${s}$${await sha(pw, s)}` },
  verify: async (pw, st) => { const [, s, h] = String(st).split('$'); return h === (await sha(pw, s)) },
  openSignup: true, // 미리보기에는 학교 명단이 없으므로 누구나 가입해 볼 수 있습니다.
})
const SESSION = 'ghu-vital-session'
const localMe = async () => {
  const id = localStorage.getItem(SESSION)
  const u = id && await localStore.get('users', id)
  if (!u) return null
  const { pw, ...rest } = u
  return rest
}

export async function api(method, path, body) {
  await detectMode()
  if (mode === 'server') {
    const GET = method === 'GET' || method === 'DELETE'
    const qs = GET && body ? '?' + new URLSearchParams(body).toString() : ''
    const r = await fetch(`${API}${path}${qs}`, {
      method, credentials: 'same-origin',
      headers: GET ? {} : { 'Content-Type': 'application/json' },
      body: GET ? undefined : JSON.stringify(body || {}),
    })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new ApiError(r.status, j.error || `오류 (${r.status})`)
    return j
  }
  try {
    if (path === '/auth/signup') { const u = await local.signup(body); localStorage.setItem(SESSION, u.id); return u }
    if (path === '/auth/login') { const u = await local.login(body); localStorage.setItem(SESSION, u.id); return u }
    if (path === '/auth/logout') { localStorage.removeItem(SESSION); return { ok: true } }
    return await local.handle(method, path, body || {}, await localMe())
  } catch (e) {
    if (e instanceof ApiError) throw e
    throw new ApiError(500, e.message)
  }
}

// 파일함은 학교 서버에서만 실제 파일을 보관합니다.
export async function uploadFile(file) {
  const r = await fetch(`${API}/files`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new ApiError(r.status, j.error || '올리지 못했습니다.')
  return j
}
export const fileUrl = id => `${API}/files/${id}`
