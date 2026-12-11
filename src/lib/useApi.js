import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

/* 서버(또는 미리보기 저장소)에서 목록을 읽고, 바꾼 뒤 다시 읽습니다. */
export function useApi(path, params) {
  const key = path ? path + JSON.stringify(params || {}) : ''
  const [s, setS] = useState({ data: null, error: '', loading: !!path })
  const load = useCallback(async () => {
    if (!path) return
    try { setS({ data: await api('GET', path, params), error: '', loading: false }) } catch (e) { setS({ data: null, error: e.message, loading: false }) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  useEffect(() => { load() }, [load])
  return [s.data, load, s]
}

// 버튼 동작: 요청 → 다시 읽기, 오류는 문구로 돌려줍니다.
export async function act(fn, reload, setErr) {
  try { setErr?.(''); const r = await fn(); await reload?.(); return r } catch (e) { setErr ? setErr(e.message) : alert(e.message); return null }
}
