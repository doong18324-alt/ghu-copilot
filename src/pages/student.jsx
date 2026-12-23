import { Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { Hero, TaskPage } from './common.jsx'
import { Card, Feature, PageHead, Empty, Icon } from '../components/ui.jsx'
import { maskPII, findPII } from '../lib/privacy.js'
import { api } from '../lib/api.js'
import { useApi, act } from '../lib/useApi.js'
import { useSession } from '../lib/session.jsx'
import { buildPrompt, botRules } from '../lib/promptCopy.js'
import ChatPanel from '../components/ChatPanel.jsx'
import PromptOut from '../components/PromptOut.jsx'
import { NATIVE } from '../webapps/index.js'
import { appById } from '../data/webapps.js'

const COURSE_BADGE = { 대기: ['amber', '교수 승인 대기'], 승인: ['green', '이용 가능'], 거절: ['red', '승인되지 않음'] }

export function StudentHome() {
  const [courses] = useApi('/courses')
  const [rec] = useApi('/me/records')
  const list = courses || []
  return (
    <>
      <Hero title="궁금한 것을 물어보세요" desc="휴학, 수강신청, 성적, 졸업처럼 학칙과 교학 규정에 있는 내용을 물어보면 지후가 해당 조항 원문을 찾아 드립니다." placeholder="예: 휴학은 몇 학기까지 할 수 있나요?" chips={['휴학 절차 알려 줘', '재수강 성적 인정', '졸업 학점 기준', '학사경고 기준']} />
      <div className="grid">
        <Card title="내 교과목방" action={<Link to="courses" className="small">교과목 등록</Link>}>
          {list.length === 0 ? <Empty>등록한 교과목이 없습니다. 교수님이 알려 준 참여 코드로 등록하세요.</Empty> : (
            <ul className="list">{list.map(c => <li key={c.id}><span>{c.name}</span><span className={`badge ${COURSE_BADGE[c.status][0]}`}>{COURSE_BADGE[c.status][1]}</span></li>)}</ul>
          )}
        </Card>
        <Card title="국가고시 대비" action={<Link to="exam" className="small">풀러 가기</Link>}>
          <p className="muted">직종별 문항을 과목별로 풀고, 풀던 시험과 오답노트는 계정에 저장되어 어디서든 이어서 풉니다.</p>
        </Card>
        <Card title="이수 기록·마일리지" action={<Link to="records" className="small">자세히</Link>}>
          <div className="stat-row">
            <div className="stat" style={{ background: 'var(--blue-soft)' }}><b>{rec?.rows.length ?? 0}</b><span>수료 프로그램</span></div>
            <div className="stat" style={{ background: 'var(--green-soft)' }}><b>{rec ? +rec.total.toFixed(2) : 0}</b><span>마일리지</span></div>
          </div>
        </Card>
      </div>
      <div className="grid">
        <Feature to="notes" icon="doc" tone="amber" title="학습 노트" desc="필기를 요약, 용어, 복습 퀴즈로 정리하는 프롬프트" />
        <Feature to="clinical" icon="doc" tone="green" title="실습 일지 도우미" desc="환자 식별정보를 가리고 일지 정리 프롬프트 만들기" />
        <Feature to="room" icon="calendar" title="스터디룸 예약" desc="직원이 열어 둔 시간에 바로 예약" />
        <Feature to="programs" icon="calendar" tone="green" title="프로그램 신청" desc="서포터즈, 자격증 과정, 비교과를 보고 바로 신청" />
        <Feature to="resume" icon="doc" tone="amber" title="이력서 만들기" desc="사진과 활동을 넣어 PDF·워드 이력서 완성" />
      </div>
    </>
  )
}

export function MyCourses() {
  const [data, reload] = useApi('/courses')
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const courses = data || []
  async function join(e) {
    e.preventDefault()
    if (!code.trim()) return
    const r = await act(() => api('POST', '/courses/join', { code: code.trim() }), reload, setErr)
    if (r) { setCode(''); setMsg(`‘${r.name}’ 교과목방에 등록을 신청했습니다. 교수님이 승인하면 AI 조교를 쓸 수 있습니다.`) }
  }
  const leave = c => window.confirm(`‘${c.name}’ 등록을 취소할까요?`) && act(() => api('DELETE', `/courses/${c.id}/enroll`), reload, setErr)
  const ready = courses.filter(c => c.status === '승인')
  const cur = ready.find(c => c.id === open) || ready[0]
  return (
    <>
      <PageHead title="내 교과목방" desc="참여 코드로 등록하고 교수님이 승인하면 그 과목의 AI 조교 규칙이 담긴 프롬프트를 쓸 수 있습니다." />
      <Card title="교과목 등록">
        <form className="row" onSubmit={join}>
          <label className="sr-only" htmlFor="jc">참여 코드</label>
          <input id="jc" className="input" style={{ flex: 1 }} placeholder="참여 코드 입력" value={code} onChange={e => setCode(e.target.value)} />
          <button className="btn primary">등록 신청</button>
        </form>
        {msg && <div className="check ok" role="status">{msg}</div>}
        {err && <div className="check warn" role="alert">{err}</div>}
        {courses.length === 0 ? <Empty>등록한 교과목이 없습니다.</Empty> : (
          <ul className="list">{courses.map(c => (
            <li key={c.id}><span>{c.name} <span className="muted small">{c.owner} 교수</span></span>
              <span className="row" style={{ gap: 8 }}>
                <span className={`badge ${COURSE_BADGE[c.status][0]}`}>{COURSE_BADGE[c.status][1]}</span>
                {c.status !== '승인' && <button className="btn" style={{ minHeight: 34, padding: '0 10px' }} onClick={() => leave(c)}>취소</button>}
              </span>
            </li>
          ))}</ul>
        )}
      </Card>
      {cur && (
        <Card title={`${cur.name} AI 조교`} action={ready.length > 1 && (
          <select className="input select" style={{ width: 'auto' }} value={cur.id} onChange={e => setOpen(e.target.value)} aria-label="교과목 고르기">{ready.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        )}>
          <p className="muted small" style={{ margin: 0 }}>질문을 적으면 교수님이 정한 답변 규칙(범위, 힌트 방식, 말투)과 강의자료가 함께 담긴 프롬프트가 만들어집니다. 평소 쓰는 AI에 붙여 넣으세요.</p>
          {!cur.bot ? <Empty>교수님이 이 과목의 강좌봇을 아직 공개하지 않았습니다.</Empty> : <ChatPanel key={cur.id} task="coursebot" placeholder="이 과목에 대해 질문하세요" context={[botRules(cur.bot || {}, cur.name), cur.bot?.materials ? `[강의자료]\n${cur.bot.materials}` : ''].filter(Boolean).join('\n\n')} />}
        </Card>
      )}
    </>
  )
}

export function Exam() {
  const App = NATIVE['license-cbt']
  return (
    <div className="wa">
      <Suspense fallback={<Empty>문항을 불러오는 중입니다.</Empty>}>
        <App app={appById('license-cbt')} />
      </Suspense>
    </div>
  )
}

export function Clinical() {
  const [raw, setRaw] = useState('')
  const [out, setOut] = useState('')
  const masked = maskPII(raw)
  const pii = findPII(raw)
  return (
    <>
      <PageHead title="실습 일지 도우미" desc="현장실습 메모에서 환자 식별정보를 가리고, 학과 일지 양식으로 정리해 달라는 프롬프트를 만듭니다." />
      <div className="row check bad" style={{ alignItems: 'center' }}><Icon name="alert" size={20} />환자 이름, 등록번호, 주민등록번호, 연락처는 프롬프트에 넣기 전에 자동으로 가려집니다. 그래도 가능한 한 처음부터 입력하지 마세요.</div>
      <div className="grid-2">
        <Card title="오늘 실습 메모">
          <label className="sr-only" htmlFor="cl-raw">실습 메모</label>
          <textarea id="cl-raw" className="textarea" style={{ minHeight: 220 }} value={raw} onChange={e => { setRaw(e.target.value); setOut('') }} placeholder="예: 우측 무릎 수술 후 3일차 환자, 관절가동범위 측정 참관" />
          {pii.length > 0 && <div className="check warn">가려진 항목: {pii.map(p => `${p.label} ${p.count}건`).join(', ')}</div>}
          <button className="btn primary" onClick={() => setOut(buildPrompt('clinical', `다음 실습 메모를 실습 일지 양식(실습 일자와 부서, 관찰·수행 내용, 학습 포인트, 다음 실습 목표)으로 정리해 주세요.\n\n${masked}`))} disabled={!raw.trim()}>프롬프트 만들기</button>
        </Card>
        <Card title="AI에 붙여 넣을 프롬프트">
          <PromptOut text={out} empty="메모를 적고 프롬프트 만들기를 누르세요. 가려진 내용이 담깁니다." />
        </Card>
      </div>
    </>
  )
}

const DAYS = ['일', '월', '화', '수', '목', '금', '토']
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)

export function StudyRoom() {
  const [date, setDate] = useState(kst())
  const [data, reload] = useApi('/rooms', { date })
  const [err, setErr] = useState('')
  const rooms = data?.rooms || []
  const toggle = (r, slot, mine) => act(() => api(mine ? 'DELETE' : 'POST', `/rooms/${r.id}/reserve`, { date, slot }), reload, setErr)
  return (
    <>
      <PageHead title="스터디룸 예약" desc="담당 직원이 열어 둔 방과 시간에 바로 예약합니다. 예약은 내 계정에 저장되고 직원이 현황을 확인합니다." />
      <Card>
        <div className="row"><label htmlFor="rdate" className="small">날짜</label><input id="rdate" type="date" className="input" style={{ width: 180 }} min={kst()} value={date} onChange={e => setDate(e.target.value)} />
          <span className="badge navy">내 예약</span><span className="badge">예약됨</span></div>
        {err && <div className="check warn" role="alert">{err}</div>}
        {rooms.length === 0 ? <Empty>이 날 예약할 수 있는 스터디룸이 없습니다. 운영 요일과 시간은 담당 부서가 정합니다.</Empty> : rooms.map(r => (
          <div key={r.id} className="stack" style={{ gap: 8 }}>
            <b className="small">{r.name}{r.place ? ` · ${r.place}` : ''} <span className="muted">하루 {r.perDay || 2}시간까지</span></b>
            <div className="slot-grid">
              {r.slots.map(s => {
                const b = r.booked.find(x => x.slot === s)
                const mine = !!b?.mine
                return <button key={s} className={`slot ${mine ? 'mine' : ''} ${b && !mine ? 'taken' : ''}`} disabled={!!b && !mine} aria-pressed={mine} onClick={() => toggle(r, s, mine)}>{s}</button>
              })}
            </div>
          </div>
        ))}
      </Card>
    </>
  )
}

export function Records() {
  const [rec] = useApi('/me/records')
  const { user } = useSession()
  return (
    <>
      <PageHead title="이수 기록·마일리지" desc="담당자가 수료 처리한 프로그램이 여기에 쌓입니다. 마일리지는 프로그램별 가중치를 곱해 더한 값이며, 가중치는 교수진이 정하고 변경 기록이 남습니다." />
      <Card>
        <div className="stat-row">
          <div className="stat" style={{ background: 'var(--blue-soft)' }}><b>{rec?.rows.length ?? 0}</b><span>수료 프로그램</span></div>
          <div className="stat" style={{ background: 'var(--green-soft)' }}><b>{rec ? +rec.total.toFixed(2) : 0}</b><span>마일리지 합계</span></div>
        </div>
        <p className="muted small" style={{ margin: 0 }}>{user.name} · {user.id} · {user.dept}{user.grade ? ` ${user.grade}학년` : ''}</p>
      </Card>
      <Card title="수료한 프로그램">
        {!rec || rec.rows.length === 0 ? <Empty>아직 수료 처리된 프로그램이 없습니다. 프로그램을 마치면 담당자가 수료 처리합니다.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">수료일</th><th scope="col">프로그램</th><th scope="col">구분</th><th scope="col">주관</th><th scope="col">가중치</th></tr></thead>
            <tbody>{rec.rows.map(r => <tr key={r.pid}><td>{r.doneAt}</td><td>{r.title}</td><td>{r.type}</td><td>{r.dept}</td><td>{r.weight}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
    </>
  )
}

export function Notes() {
  return <TaskPage task="notes" title="학습 노트" desc="수업 필기를 붙여 넣으면 요약, 핵심 용어, 복습 퀴즈로 정리합니다." placeholder="필기 내용을 붙여 넣거나 정리하고 싶은 내용을 적어 주세요" />
}
