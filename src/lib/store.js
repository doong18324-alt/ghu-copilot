import { useEffect, useState } from 'react'

/* 개인 저장(이어 풀기, 이력서, 할 일, 메모 등).
   학교 서버에 로그인하면 계정별로 서버에 저장되고, 미리보기에서는 이 브라우저에 저장됩니다. */
const PREFIX = 'ghu-copilot:'
let server = null // { cache, put(key, value) }
const timers = new Map()

export function setServerKv(cache, put) { server = cache ? { cache, put } : null }

function load(key, fallback) {
  if (server) return key in server.cache ? server.cache[key] : fallback
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function save(key, value) {
  if (server) {
    if (server.cache[key] === value) return
    server.cache[key] = value
    clearTimeout(timers.get(key))
    timers.set(key, setTimeout(() => server?.put(key, value), 600))
    return
  }
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch { /* 저장 불가 환경 */ }
}

export function useStored(key, fallback) {
  const [state, setState] = useState(() => ({ key, value: load(key, fallback) }))
  let current = state
  // 같은 화면이 다른 저장 키로 다시 쓰일 때 이전 값이 새 키에 섞이지 않게 다시 읽습니다.
  if (state.key !== key) {
    current = { key, value: load(key, fallback) }
    setState(current)
  }
  useEffect(() => { save(current.key, current.value) }, [current.key, current.value])
  const setValue = next => setState(s => ({ key: s.key, value: typeof next === 'function' ? next(s.value) : next }))
  return [current.value, setValue]
}

export const uid = () => Math.random().toString(36).slice(2, 10)

export function roleFromPath(pathname) {
  return pathname.split('/')[1] || ''
}
