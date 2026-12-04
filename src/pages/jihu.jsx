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
      <summary>{a.no ? `「${a.src}」 ${a.no}(${a.title})` : `[${a.src}] ${a.title}`}</summary>
      {a.chap && <span className="muted small">{a.chap}</span>}
      {bodyBlocks(a.body).map((b, i) => b.rows ? (
        <div key={i} className="jihu-table-wrap">
          <table className="jihu-table">
            <thead><tr>{b.rows[0].map((c, j) => <th key={j} scope="col">{c}</th>)}</tr></thead>
            <tbody>{b.rows.slice(1).map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <p key={i}>{b.text}</p>)}
      {a.url && <p className="muted small">출처: <a href={a.url} target="_blank" rel="noreferrer">{a.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> · {a.asof}</p>}
    </details>
  )
}

function Answer({ q }) {
  const { found, direct, corrected } = askJihu(q)
  if (!found.length) return (
    <div className="msg ai jihu-msg"><span className="meta">지후</span>
      넣어 둔 자료에서 관련 내용을 찾지 못했습니다. 다른 낱말로 다시 물어보시거나 담당 부서(대표전화 062-958-7500)에 확인해 주세요.
    </div>
  )
  return (
    <div className="msg ai jihu-msg"><span className="meta">지후</span>
      {corrected && <p className="jihu-lead">"{corrected}"(으)로 바꿔 찾았습니다.</p>}
      <p className="jihu-lead">{direct ? '요청하신 조항입니다.' : `관련 자료 ${found.length}건을 찾았습니다. 조항은 원문 그대로이고, 안내와 공시 자료는 출처를 함께 적었습니다.`}</p>
      {found.map((a, i) => <Article key={a.src + a.no + a.title} a={a} open={i === 0} />)}
      {found.some(a => a.no && /따로 정한다|따로 정할 수|따로 정하는/.test(a.body)) && (
        <p className="jihu-lead muted small">위 조항 중 "따로 정한다"고 된 세부 기준은 별도 지침에 있어 지후에 들어 있지 않습니다. 담당 부서(교무처 062-958-7508, 7857)에 확인해 주세요.</p>
      )}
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
          <p className="muted">학칙·교학 규정 조항 {REG_META.count}개({REG_META.rev} 개정본)와 학교 홈페이지 안내·대학알리미 공시 자료 {REG_META.facts}건, 학교 홈페이지와 입학·생활관·도서관·상담센터 등 부속 사이트 원문, 최근 공지(학과·교수진·교육과정 포함) {REG_META.site}건을 넣어 두었습니다. 물어보면 해당 자료를 찾아 출처와 함께 보여 드립니다. 일정과 수치는 바뀔 수 있으니 중요한 일은 담당 부서에 확인해 주세요.</p>
        </div>
      </Card>
      <Card>
        <div className="chat-log jihu-log" aria-live="polite">
          {log.length === 0 && <p className="muted">예: “휴학 신청은 어떻게 하나요?”, “기말시험은 언제예요?”, “교학 규정 제25조”</p>}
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
          <input id="jihu-q" className="input" style={{ flex: '1 1 280px' }} value={q} onChange={e => setQ(e.target.value)} placeholder="학칙, 학사일정, 장학, 학교 현황을 물어보세요" />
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
