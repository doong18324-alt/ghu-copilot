import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Hero } from './common.jsx'
import { Card, Feature, PageHead, Empty } from '../components/ui.jsx'
import { useStored, uid } from '../lib/store.js'
import { buildPrompt } from '../lib/promptCopy.js'
import PromptOut from '../components/PromptOut.jsx'
import { checkDocument } from '../lib/docCheck.js'

const STAGES = ['사업계획', '품의·기안', '집행·공문', '정산', '결과보고']
const STAGE_TASKS = {
  사업계획: ['추진 목적과 기대효과 정리', '세부 일정표 작성', '예산 산출 근거 작성'],
  '품의·기안': ['기안문 초안', '관련 규정 근거 확인', '결재선 확인'],
  '집행·공문': ['안내 공문 작성', '참여자 모집 안내문', '계약·구매 서류 점검'],
  정산: ['지출 증빙 목록 대조', '정산서 작성', '잔액 처리 확인'],
  결과보고: ['성과지표 실적 집계', '결과보고서 초안', '만족도 조사 요약'],
}

function useTodos() { return useStored('todos:staff', []) }

export function StaffHome() {
  const [todos] = useTodos()
  const [projects] = useStored('projects', [])
  const open = todos.filter(t => !t.done)
  const today = new Date().toISOString().slice(0, 10)
  const overdue = open.filter(t => t.due && t.due < today).length
  const dueToday = open.filter(t => t.due === today).length
  return (
    <>
      <Hero title="오늘 어떤 업무를 도와드릴까요?" desc="학칙과 교학 규정을 물어보면 지후가 해당 조항 원문을 찾아 드립니다." placeholder="예: 복학 신청은 언제까지 해야 하나요?" chips={['휴학 기간과 횟수', '등록금 반환 기준', '출석 인정 사유', '수업 책임 시간']} />
      <div className="grid">
        <Card title="오늘 챙길 일" action={<Link to="todo" className="small">전체 보기</Link>}>
          <div className="stat-row">
            <div className="stat" style={{ background: 'var(--red-soft)' }}><b style={{ color: 'var(--red)' }}>{overdue}</b><span>기한 지남</span></div>
            <div className="stat" style={{ background: 'var(--amber-soft)' }}><b style={{ color: 'var(--amber)' }}>{dueToday}</b><span>오늘 마감</span></div>
            <div className="stat" style={{ background: 'var(--blue-soft)' }}><b style={{ color: 'var(--blue-dark)' }}>{open.length}</b><span>열린 할 일</span></div>
          </div>
          {open.length === 0 ? <Empty>회의록에서 추출한 할 일과 직접 추가한 할 일이 여기에 모입니다.</Empty> : (
            <ul className="list">{open.slice(0, 3).map(t => <li key={t.id}><span>{t.text}</span><span className="muted small">{t.due || '기한 없음'}</span></li>)}</ul>
          )}
        </Card>
        <Card title="진행 중 업무 프로젝트" className="span-2" action={<Link to="projects" className="btn soft" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>프로젝트 관리</Link>}>
          <p className="muted">담당 사업 하나를 프로젝트로 만들면 단계마다 필요한 문서 초안과 점검표가 이어집니다.</p>
          {projects.length === 0 ? <Empty>진행 중인 프로젝트가 없습니다. 단계 명칭은 본교 전자결재 절차에 맞춰 조정합니다.</Empty> : (
            <ul className="list">{projects.slice(0, 3).map(p => <li key={p.id}><span>{p.name}</span><span className="badge navy">{STAGES[p.stage]}</span></li>)}</ul>
          )}
        </Card>
      </div>
      <div className="grid">
        <Feature to="docs" icon="doc" tone="green" title="공문·기안 작성" desc="초안 작성과 발송 전 날짜·맞춤법·개인정보 점검" />
        <Feature to="meeting" icon="check" tone="amber" title="회의 도우미" desc="회의록 정리와 할 일 자동 추출" />
      </div>
      <div className="grid">
        <Feature to="evaluation" icon="check" title="평가·인증 자료함" desc="지표별 증빙을 모으고 빠진 증빙을 알려 줍니다." />
        <Feature to="analysis" icon="search" tone="green" title="문서·데이터 분석" desc="보고서 요약, 엑셀 집계와 표 정리" />
        <Feature to="research" icon="search" tone="amber" title="심층 리서치" desc="정책·사례 조사와 출처 정리" />
      </div>
    </>
  )
}

export function Projects() {
  const [projects, setProjects] = useStored('projects', [])
  const [todos, setTodos] = useTodos()
  const [name, setName] = useState('')
  const [sel, setSel] = useState(null)
  const cur = projects.find(p => p.id === sel)

  function create(e) {
    e.preventDefault()
    if (!name.trim()) return
    const p = { id: uid(), name: name.trim(), stage: 0, done: {} }
    setProjects([p, ...projects]); setSel(p.id); setName('')
  }
  const update = patch => setProjects(projects.map(p => (p.id === cur.id ? { ...p, ...patch } : p)))
  const toggle = key => update({ done: { ...cur.done, [key]: !cur.done?.[key] } })

  return (
    <>
      <PageHead title="업무 프로젝트" desc="사업 하나를 단계별로 이어서 관리합니다. 각 단계의 체크 항목은 본교 절차에 맞춰 바꿀 수 있습니다." />
      <div className="grid-2">
        <Card title="프로젝트 목록">
          <form className="row" onSubmit={create}>
            <label className="sr-only" htmlFor="pname">프로젝트 이름</label>
            <input id="pname" className="input" style={{ flex: 1 }} placeholder="예: 2027 늘봄 강사 연수" value={name} onChange={e => setName(e.target.value)} />
            <button className="btn primary">만들기</button>
          </form>
          {projects.length === 0 ? <Empty>아직 프로젝트가 없습니다.</Empty> : (
            <ul className="list">
              {projects.map(p => (
                <li key={p.id} style={{ background: p.id === sel ? 'var(--blue-soft)' : undefined }}>
                  <button className="btn" style={{ border: 'none', background: 'transparent', padding: 0, minHeight: 'auto', textAlign: 'left' }} onClick={() => setSel(p.id)}>{p.name}</button>
                  <span className="badge navy">{STAGES[p.stage]}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={cur ? cur.name : '프로젝트를 선택하세요'}>
          {!cur ? <Empty>왼쪽에서 프로젝트를 만들거나 선택하면 단계별 점검표가 나타납니다.</Empty> : (
            <>
              <ol className="steps">
                {STAGES.map((s, i) => (
                  <li key={s} className="row" style={{ gap: 6 }}>
                    <button className={i === cur.stage ? 'on' : ''} onClick={() => update({ stage: i })}>{i + 1} {s}</button>
                    {i < STAGES.length - 1 && <span className="sep" aria-hidden="true">›</span>}
                  </li>
                ))}
              </ol>
              <ul className="list">
                {STAGE_TASKS[STAGES[cur.stage]].map(t => {
                  const key = `${cur.stage}:${t}`
                  return (
                    <li key={key}>
                      <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
                        <input type="checkbox" checked={!!cur.done?.[key]} onChange={() => toggle(key)} style={{ width: 18, height: 18 }} />
                        <span style={{ textDecoration: cur.done?.[key] ? 'line-through' : 'none' }}>{t}</span>
                      </label>
                      <span className="row" style={{ gap: 6 }}>
                        <Link className="small" to={`../chat?q=${encodeURIComponent(`[${cur.name}] ${t} 초안을 만들어 줘`)}`}>AI 초안</Link>
                        <button className="btn" style={{ minHeight: 34, padding: '0 10px' }} onClick={() => setTodos([{ id: uid(), text: `[${cur.name}] ${t}`, due: '', done: false }, ...todos])}>할 일로</button>
                      </span>
                    </li>
                  )
                })}
              </ul>
              <div className="row">
                <button className="btn" onClick={() => setProjects(projects.filter(p => p.id !== cur.id))}>프로젝트 삭제</button>
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  )
}

export function Todo() {
  const [todos, setTodos] = useTodos()
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  function add(e) {
    e.preventDefault()
    if (!text.trim()) return
    setTodos([{ id: uid(), text: text.trim(), due, done: false }, ...todos]); setText(''); setDue('')
  }
  return (
    <>
      <PageHead title="할 일" desc="직접 추가한 할 일과 회의록·업무 프로젝트에서 넘어온 할 일을 함께 관리합니다." />
      <Card>
        <form className="row" onSubmit={add}>
          <label className="sr-only" htmlFor="tt">할 일</label>
          <input id="tt" className="input" style={{ flex: '1 1 260px', width: 'auto' }} placeholder="할 일 입력" value={text} onChange={e => setText(e.target.value)} />
          <label className="sr-only" htmlFor="td">마감일</label>
          <input id="td" type="date" className="input" style={{ width: 170 }} value={due} onChange={e => setDue(e.target.value)} />
          <button className="btn primary">추가</button>
        </form>
        {todos.length === 0 ? <Empty>할 일이 없습니다.</Empty> : (
          <ul className="list">
            {todos.map(t => (
              <li key={t.id}>
                <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
                  <input type="checkbox" checked={t.done} onChange={() => setTodos(todos.map(x => (x.id === t.id ? { ...x, done: !x.done } : x)))} style={{ width: 18, height: 18 }} />
                  <span style={{ textDecoration: t.done ? 'line-through' : 'none' }}>{t.text}</span>
                </label>
                <span className="row" style={{ gap: 8 }}>
                  <span className="muted small">{t.due || '기한 없음'}</span>
                  <button className="btn" style={{ minHeight: 34, padding: '0 10px' }} onClick={() => setTodos(todos.filter(x => x.id !== t.id))}>삭제</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

export function OfficialDocs() {
  const [form, setForm] = useState({ to: '', title: '', purpose: '' })
  const [draft, setDraft] = useState('')
  const [prompt, setPrompt] = useState('')
  const [busy, setBusy] = useState(false)
  const [checks, setChecks] = useState(null)
  const set = k => e => setForm({ ...form, [k]: e.target.value })

  async function generate(e) {
    e.preventDefault()
    setBusy(true); setChecks(null)
    const prompt = `수신: ${form.to}\n제목: ${form.title}\n주요 내용: ${form.purpose}`
    setPrompt(buildPrompt('docs', `다음 내용으로 공문 초안을 작성해 주세요.\n${prompt}`))
    setBusy(false)
  }
  return (
    <>
      <PageHead title="공문·기안 작성" desc="공문 초안용 프롬프트를 만들고, AI가 쓴 초안을 붙여 넣으면 날짜 표기·맞춤법·개인정보를 점검합니다." />
      <div className="grid-2">
        <Card title="1. 초안 만들기">
          <form className="stack" onSubmit={generate}>
            <div className="field"><label htmlFor="d-to">수신</label><input id="d-to" className="input" value={form.to} onChange={set('to')} placeholder="예: 각 학과장" /></div>
            <div className="field"><label htmlFor="d-title">제목</label><input id="d-title" className="input" value={form.title} onChange={set('title')} placeholder="예: 2027학년도 AI 교수법 워크숍 참가 안내" /></div>
            <div className="field"><label htmlFor="d-p">주요 내용</label><textarea id="d-p" className="textarea" value={form.purpose} onChange={set('purpose')} placeholder="일시, 장소, 대상, 요청 사항 등을 적어 주세요" /></div>
            <button className="btn primary" disabled={busy}>프롬프트 만들기</button>
          </form>
          {prompt && <PromptOut text={prompt} />}
        </Card>
        <Card title="2. 검토와 발송 전 점검">
          <div className="field">
            <label htmlFor="d-draft">AI가 만든 초안을 붙여 넣으세요 (직접 고쳐 쓸 수 있습니다)</label>
            <textarea id="d-draft" className="textarea" style={{ minHeight: 260 }} value={draft} onChange={e => setDraft(e.target.value)} placeholder="붙여 넣은 뒤 발송 전 점검을 누르면 날짜 표기, 맞춤법, 개인정보를 확인합니다." />
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => setChecks(checkDocument(draft))} disabled={!draft.trim()}>발송 전 점검</button>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(draft)} disabled={!draft.trim()}>복사</button>
          </div>
          {checks && <div className="stack" style={{ gap: 6 }}>{checks.map((c, i) => <div key={i} className={`check ${c.level}`}>{c.text}</div>)}</div>}
        </Card>
      </div>
    </>
  )
}

function extractActions(text) {
  return text.split(/\n|(?<=[.다])\s+/)
    .map(s => s.trim())
    .filter(s => /(까지|하기로|담당|요청|제출|준비|검토하기|확인하기)/.test(s) && s.length > 4)
    .slice(0, 10)
}

export function Meeting() {
  const [text, setText] = useState('')
  const [summary, setSummary] = useState('')
  const [actions, setActions] = useState([])
  const [todos, setTodos] = useTodos()
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    setActions(extractActions(text))
    setSummary(buildPrompt('meeting', `다음 회의 메모를 정리해 주세요.\n\n${text}`))
    setBusy(false)
  }
  return (
    <>
      <PageHead title="회의 도우미" desc="회의 메모를 붙여 넣으면 요약과 할 일을 정리합니다." />
      <div className="grid-2">
        <Card title="회의 내용">
          <div className="field"><label htmlFor="m-text">회의 메모 붙여 넣기</label><textarea id="m-text" className="textarea" style={{ minHeight: 240 }} value={text} onChange={e => setText(e.target.value)} placeholder={'예: 홍보 영상은 기획팀이 11월 30일까지 준비하기로 함.\n예산안은 다음 회의 전까지 재무팀 검토 요청.'} /></div>
          <button className="btn primary" onClick={run} disabled={busy || !text.trim()}>정리하기</button>
        </Card>
        <Card title="정리 결과">
          <PromptOut text={summary} empty="정리하기를 누르면 AI에 붙여 넣을 프롬프트가 만들어집니다. 할 일 추출은 바로 작동합니다." />
          <h3 style={{ fontSize: 15 }}>추출된 할 일</h3>
          {actions.length === 0 ? <Empty>"~까지", "~하기로", "담당" 같은 표현이 들어간 문장을 할 일로 뽑습니다.</Empty> : (
            <>
              <ul className="list">{actions.map((a, i) => <li key={i}>{a}</li>)}</ul>
              <button className="btn soft" onClick={() => { setTodos([...actions.map(a => ({ id: uid(), text: a, due: '', done: false })), ...todos]); setActions([]) }}>모두 할 일에 추가</button>
            </>
          )}
        </Card>
      </div>
    </>
  )
}

export function Evaluation() {
  const [items, setItems] = useStored('evaluation', [
    { id: uid(), name: '[지표명 1]', need: 3, files: [] },
    { id: uid(), name: '[지표명 2]', need: 2, files: [] },
  ])
  const [name, setName] = useState('')
  const attach = (id, e) => {
    const names = [...e.target.files].map(f => f.name)
    setItems(items.map(it => (it.id === id ? { ...it, files: [...it.files, ...names] } : it)))
    e.target.value = ''
  }
  const missing = items.filter(it => it.files.length < it.need).length
  return (
    <>
      <PageHead title="평가·인증 자료함" desc="기관평가인증·사업 성과지표의 지표별 증빙을 모읍니다. 지표 이름과 필요한 증빙 수는 실제 지표에 맞게 바꿔 쓰세요." />
      <Card title={`증빙 현황 (부족 ${missing}개 지표)`}>
        <form className="row" onSubmit={e => { e.preventDefault(); if (name.trim()) { setItems([...items, { id: uid(), name: name.trim(), need: 1, files: [] }]); setName('') } }}>
          <label className="sr-only" htmlFor="ev-name">지표 이름</label>
          <input id="ev-name" className="input" style={{ flex: 1 }} placeholder="지표 이름 추가" value={name} onChange={e => setName(e.target.value)} />
          <button className="btn primary">추가</button>
        </form>
        <div className="table-wrap">
          <table>
            <thead><tr><th scope="col">지표</th><th scope="col">필요 증빙</th><th scope="col">등록된 증빙</th><th scope="col">상태</th><th scope="col"><span className="sr-only">작업</span></th></tr></thead>
            <tbody>
              {items.map(it => (
                <tr key={it.id}>
                  <td>{it.name}</td>
                  <td>
                    <label className="sr-only" htmlFor={`need-${it.id}`}>필요 증빙 수</label>
                    <input id={`need-${it.id}`} type="number" min="1" className="input" style={{ width: 80 }} value={it.need} onChange={e => setItems(items.map(x => (x.id === it.id ? { ...x, need: Number(e.target.value) || 1 } : x)))} />
                  </td>
                  <td className="small">{it.files.length ? it.files.join(', ') : '없음'}</td>
                  <td>{it.files.length >= it.need ? <span className="badge green">충족</span> : <span className="badge red">{it.need - it.files.length}건 부족</span>}</td>
                  <td><label className="btn soft" style={{ display: 'inline-flex', alignItems: 'center' }}>증빙 추가<input type="file" multiple className="sr-only" onChange={e => attach(it.id, e)} /></label></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
