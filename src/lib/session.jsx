import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, detectMode } from './api.js'
import { setServerKv } from './store.js'

const Ctx = createContext(null)
export const useSession = () => useContext(Ctx)

// 계정 역할에 따라 열 수 있는 앱. 관리자는 네 앱을 모두 엽니다.
export function allowedApps(user) {
  if (!user) return []
  if (user.role === 'admin') return ['admin', 'faculty', 'staff', 'student']
  return [user.role]
}
export const homeOf = user => (user?.role === 'admin' ? '/admin' : user ? `/${user.role}` : '/start')

export function SessionProvider({ children }) {
  const [state, setState] = useState({ ready: false, mode: null, user: null })

  const enter = useCallback(async (mode, user) => {
    if (mode === 'server' && user) {
      const kv = await api('GET', '/kv').catch(() => ({}))
      setServerKv(kv, (k, v) => api('PUT', `/kv/${encodeURIComponent(k)}`, { value: v }).catch(() => {}))
    } else {
      setServerKv(null)
    }
    setState({ ready: true, mode, user })
  }, [])

  useEffect(() => {
    (async () => {
      const mode = await detectMode()
      const user = await api('GET', '/me').catch(() => null)
      await enter(mode, user)
    })()
  }, [enter])

  const value = {
    ...state,
    async login(id, pw) { const u = await api('POST', '/auth/login', { id, pw }); await enter(state.mode, u); return u },
    async signup(form) { const u = await api('POST', '/auth/signup', form); await enter(state.mode, u); return u },
    async logout() { await api('POST', '/auth/logout').catch(() => {}); await enter(state.mode, null) },
    setUser(u) { setState(s => ({ ...s, user: u })) },
  }
  if (!state.ready) return <div className="boot" aria-busy="true" />
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
