import { useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { Card } from '../components/ui.jsx'
import { useStored, roleFromPath } from '../lib/store.js'
import { askJihu, bodyBlocks, REG_META, JIHU_SUGGEST } from '../lib/jihu.js'
import jihu from '../assets/jihu.webp'

/* 지후 AI: 학칙·교학 규정을 물으면 해당 조항 원문을 그대로 보여 줍니다. AI 호출이 없습니다. */

function Article({ a, open }) {
  return (
    <details className="jihu-art" open={open}>
      <summary>「{a.src}」 {a.no}({a.title})</summary>
      {a.chap && <span className="muted small">{a.chap}</span>}
      {bodyBlocks(a.body).map((b, i) => b.rows ? (
        <div key={i} className="jihu-table-wrap">
          <table className="jihu-table">
            <thead><tr>{b.rows[0].map((c, j) => <th key={j} scope="col">{c}</th>)}</tr></thead>
            <tbody>{b.rows.slice(1).map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <p key={i}>{b.text}</p>)}
    </details>
  )
}

function Answer({ q }) {
  const { found, direct } = askJihu(q)
  if (!found.length) return (
    <div className="msg ai jihu-msg"><span className="meta">지후</span>
      학칙과 교학 규정에서 관련 조항을 찾지 못했습니다. 다른 낱말로 다시 물어보시거나, 두 규정에 없는 내용(세부 일정, 장학 기준 등)은 담당 부서에 확인해 주세요.
    </div>
  )
  return (
    <div className="msg ai jihu-msg"><span className="meta">지후</span>
      <p className="jihu-lead">{direct ? '요청하신 조항입니다.' : `관련 조항 ${found.length}건을 찾았습니다. 원문 그대로입니다.`}</p>
      {found.map((a, i) => <Article key={a.src + a.no} a={a} open={i === 0} />)}
    </div>
  )
}

export function JihuPage() {
  const [params] = useSearchParams()
  const initial = (params.get('q') || '').trim()
  const role = roleFromPath(useLocation().pathname)
  const [log, setLog] = useStored(`jihu:${role}`, [])
  const [q, setQ] = useState('')
  const end = useRef(null)
  const asked = useRef('')
  const ask = text => {
    const t = (text ?? q).trim()
    if (!t) return
    setLog(l => [...l, t].slice(-30)); setQ('')
  }
  useEffect(() => {
    if (initial && asked.current !== initial) { asked.current = initial; ask(initial) }
  }, [initial])
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [log.length])
  return (
    <>
      <Card className="jihu-head">
        <img src={jihu} alt="광주보건대학교 AI 캐릭터 지후" width="112" height="112" />
        <div className="stack" style={{ gap: 6 }}>
          <h1 className="page-title">지후 AI</h1>
          <p className="muted">학칙과 교학 규정을 물어보면 해당 조항을 찾아 원문 그대로 보여 드립니다. 기준은 {REG_META.rev} 개정본이며 조항 {REG_META.count}개가 들어 있습니다. 세부 일정과 절차는 담당 부서에 확인해 주세요.</p>
        </div>
      </Card>
      <Card>
        <div className="chat-log jihu-log" aria-live="polite">
          {log.length === 0 && <p className="muted">예: “휴학은 몇 학기까지 할 수 있나요?”, “교학 규정 제25조”</p>}
          {log.map((t, i) => (
            <div key={i} className="stack" style={{ gap: 10 }}>
              <div className="msg user">{t}</div>
              <Answer q={t} />
            </div>
          ))}
          <div ref={end} />
        </div>
        <form className="row" onSubmit={e => { e.preventDefault(); ask() }}>
          <label className="sr-only" htmlFor="jihu-q">질문</label>
          <input id="jihu-q" className="input" style={{ flex: '1 1 280px' }} value={q} onChange={e => setQ(e.target.value)} placeholder="학칙·교학 규정에 대해 물어보세요" />
          <button className="btn primary" disabled={!q.trim()}>물어보기</button>
          {log.length > 0 && <button type="button" className="btn ghost" onClick={() => setLog([])}>대화 비우기</button>}
        </form>
        <div className="row" style={{ gap: 8 }}>
          {JIHU_SUGGEST.map(s => <button key={s} type="button" className="chip" onClick={() => ask(s)}>{s}</button>)}
        </div>
      </Card>
    </>
  )
}
