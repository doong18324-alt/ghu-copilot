import { useState } from 'react'
import { Card, PageHead, Empty } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { useApi, act } from '../lib/useApi.js'
import { useSession } from '../lib/session.jsx'
import { fromCSV } from '../webapps/license-cbt.jsx'
import { JOBS } from '../webapps/cbt-data.js'

/* ── 학과 국가고시 문항(교수): CSV로 올리면 같은 학과 학생의 국가고시 대비에 들어갑니다 ── */
export default function CbtItems() {
  const { user } = useSession()
  const [data, reload] = useApi('/cbt/items')
  const [job, setJob] = useState(JOBS[0].id)
  const [title, setTitle] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  async function onFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const { out, errors } = fromCSV(await file.text(), job)
    if (out.length === 0) return setErr(`올릴 수 있는 문항이 없습니다.${errors.length ? ` 형식이 맞지 않은 행: ${errors.slice(0, 10).join(', ')}` : ''}`)
    const r = await act(() => api('POST', '/cbt/items', { title: title || file.name.replace(/\.csv$/i, ''), job, items: out }), reload, setErr)
    if (r) { setMsg(`${r.count}문항을 올렸습니다.${errors.length ? ` 형식이 맞지 않은 ${errors.length}행은 건너뛰었습니다.` : ''}`); setTitle('') }
  }
  const remove = x => window.confirm(`‘${x.title}’ 문항 묶음을 지울까요?`) && act(() => api('DELETE', `/cbt/items/${x.id}`), reload, setErr)
  const sets = data || []
  return (
    <>
      <PageHead title="학과 국가고시 문항" desc={`올린 문항은 ${user.dept || '내 학과'} 학생의 '국가고시 대비'에만 나타납니다. 다른 학과 학생에게는 보이지 않습니다.`} />
      <Card title="문항 올리기">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '0 0 200px' }}><label htmlFor="c-job">직종</label>
            <select id="c-job" className="input" value={job} onChange={e => setJob(e.target.value)}>{JOBS.map(j => <option key={j.id} value={j.id}>{j.name}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 240px' }}><label htmlFor="c-title">묶음 이름</label>
            <input id="c-title" className="input" placeholder="예: 2027 모의고사 1회" value={title} onChange={e => setTitle(e.target.value)} /></div>
          <label className="btn primary" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>CSV 파일 선택<input type="file" accept=".csv,text/csv" hidden onChange={onFile} /></label>
        </div>
        <p className="muted small" style={{ margin: 0 }}>CSV 열 순서: 직종, 과목, (비움), 문제, 사례, 보기1~보기5, 정답(1~5), 해설. 국가고시 대비 화면의 &lsquo;CSV 서식 내려받기&rsquo;와 같은 서식입니다. 국시원 기출 원문을 그대로 옮기지 마세요.</p>
        {msg && <div className="check ok" role="status">{msg}</div>}
        {err && <div className="check warn" role="alert">{err}</div>}
      </Card>
      <Card title="올라간 문항">
        {sets.length === 0 ? <Empty>아직 올린 문항이 없습니다.</Empty> : (
          <ul className="list">{sets.map(x => (
            <li key={x.id}><span>{x.title} <span className="muted small">{x.dept} · {JOBS.find(j => j.id === x.job)?.name || x.job} · {x.items.length}문항 · {x.created.slice(0, 10)}</span></span>
              {(x.mine || user.role === 'admin') && <button className="btn" onClick={() => remove(x)}>삭제</button>}</li>
          ))}</ul>
        )}
      </Card>
    </>
  )
}

