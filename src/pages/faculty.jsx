import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Hero } from './common.jsx'
import { Card, Feature, PageHead, Empty } from '../components/ui.jsx'
import ChatPanel from '../components/ChatPanel.jsx'
import { api } from '../lib/api.js'
import { useApi, act } from '../lib/useApi.js'
import { usePrograms, programState, ProgramCard } from './shared.jsx'
import { buildPrompt, botRules } from '../lib/promptCopy.js'
import PromptOut from '../components/PromptOut.jsx'

function useCourses() { const [d, reload] = useApi('/courses'); return [d || [], reload] }

export function FacultyHome() {
  const [courses] = useCourses()
  return (
    <>
      <Hero title="수업과 연구, 무엇부터 시작할까요?" desc="학칙과 교학 규정을 물어보면 지후가 해당 조항 원문을 찾아 드립니다." placeholder="예: 성적 입력은 언제까지 해야 하나요?" chips={['수업 책임 시간', '성적 입력 기한', '휴강과 보강', '출석 인정 사유']} />
      <Card title="내 강좌" action={<Link to="courses" className="btn soft" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>강좌 관리</Link>}>
        {courses.length === 0 ? <Empty>개설한 강좌방이 없습니다. 강좌방을 열면 학생이 등록을 신청하고, 승인한 학생만 강좌봇을 쓸 수 있습니다.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">강좌</th><th scope="col">수강 승인 대기</th><th scope="col">강좌봇</th><th scope="col">참여 코드</th></tr></thead>
              <tbody>{courses.map(c => (
                <tr key={c.id}><td>{c.name}</td><td>{c.students.filter(x => x.status === '대기').length}명</td><td>{c.bot?.published ? <span className="badge green">공개 중</span> : <span className="badge">미공개</span>}</td><td>{c.code}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      <div className="grid">
        <Feature to="bot" icon="bot" title="강좌봇 빌더" desc="강의자료 범위 안에서만 답하는 AI 조교 만들기" />
        <Feature to="items" icon="doc" tone="green" title="문항 출제" desc="출제 조건을 담은 프롬프트 만들기" />
        <Feature to="mileage" icon="search" tone="amber" title="마일리지 대시보드" desc="학생별 프로그램 이수 횟수와 가중치 합계" />
      </div>
      <div className="grid">
        <Feature to="research" icon="search" title="연구에 AI 쓰기" desc="문헌 검토, 통계 코드, IRB 서식 초안, 영문 교정" />
        <Feature to="apps" icon="code" tone="green" title="전공 앱 만들기" desc="말로 설명해 전공 실습용 웹앱 만들기" />
        <Feature to="training" icon="cap" tone="amber" title="역량강화 과정" desc="AI 교수법·연구 활용 워크숍 신청" />
      </div>
    </>
  )
}

export function Courses() {
  const [courses, reload] = useCourses()
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  async function add(e) {
    e.preventDefault()
    if (!name.trim()) return
    if (await act(() => api('POST', '/courses', { name: name.trim() }), reload, setErr)) setName('')
  }
  const decide = (cid, sid, ok) => act(() => api('PUT', `/courses/${cid}/enroll/${sid}`, { status: ok ? '승인' : '거절' }), reload, setErr)
  const remove = c => window.confirm(`‘${c.name}’ 강좌방을 지울까요? 등록한 학생 기록도 함께 지워집니다.`) && act(() => api('DELETE', `/courses/${c.id}`), reload, setErr)
  return (
    <>
      <PageHead title="내 강좌" desc="강좌방을 열고 참여 코드를 학생에게 알려 주세요. 학생이 코드로 신청하면 여기서 승인합니다. 승인한 학생만 강좌봇 규칙을 쓸 수 있습니다." />
      <Card title="강좌방 개설">
        <form className="row" onSubmit={add}>
          <label className="sr-only" htmlFor="cname">교과목명</label>
          <input id="cname" className="input" style={{ flex: 1 }} placeholder="교과목명 입력" value={name} onChange={e => setName(e.target.value)} />
          <button className="btn primary">개설</button>
        </form>
        {err && <div className="check warn" role="alert">{err}</div>}
      </Card>
      {courses.length === 0 ? <Empty>개설한 강좌방이 없습니다.</Empty> : courses.map(c => {
        const wait = c.students.filter(x => x.status === '대기')
        const ok = c.students.filter(x => x.status === '승인')
        return (
          <Card key={c.id} title={c.name} action={<span className="badge blue">참여 코드 {c.code}</span>}>
            <div className="grid-2">
              <div className="stack">
                <b className="small">승인 대기 {wait.length}명</b>
                {wait.length === 0 ? <Empty>대기 중인 학생이 없습니다.</Empty> : (
                  <ul className="list">{wait.map(x => <li key={x.id}><span>{x.name} <span className="muted small">{x.id} · {x.dept}{x.grade ? ` ${x.grade}학년` : ''}</span></span>
                    <span className="row" style={{ gap: 6 }}><button className="btn soft" onClick={() => decide(c.id, x.id, true)}>승인</button><button className="btn" onClick={() => decide(c.id, x.id, false)}>거절</button></span></li>)}</ul>
                )}
              </div>
              <div className="stack">
                <b className="small">수강생 {ok.length}명</b>
                {ok.length === 0 ? <Empty>승인한 학생이 여기에 표시됩니다.</Empty> : <ul className="list">{ok.map(x => <li key={x.id}><span>{x.name} <span className="muted small">{x.id} · {x.dept}</span></span><button className="btn" onClick={() => decide(c.id, x.id, false)}>승인 취소</button></li>)}</ul>}
              </div>
            </div>
            <div className="row">
              <Link to="../bot" className="small">이 강좌의 강좌봇 설정</Link>
              <button className="btn" onClick={() => remove(c)}>강좌방 삭제</button>
            </div>
          </Card>
        )
      })}
    </>
  )
}

const BOT_STEPS = ['강의자료', '답변 범위', '힌트·정답 공개', '미리 보기', '공개']

export function BotBuilder() {
  const [courses, reload] = useCourses()
  const [cid, setCid] = useState('')
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(null)
  const [msg, setMsg] = useState('')
  const course = courses.find(c => c.id === cid) || courses[0]
  const bot = draft && draft.cid === course?.id ? draft.bot : { scope: 'materials', hint: 'hint-first', tone: '친절하고 간결하게', published: false, materials: '', ...(course?.bot || {}) }
  const save = patch => setDraft({ cid: course.id, bot: { ...bot, ...patch } })
  async function commit(patch = {}) {
    const next = { ...bot, ...patch }
    const r = await act(() => api('PUT', `/courses/${course.id}`, { bot: next }), reload, setMsg)
    if (r) { setDraft(null); setMsg(''); setMsg('저장했습니다.'); setTimeout(() => setMsg(''), 3000) }
  }
  if (courses.length === 0) {
    return (<><PageHead title="강좌봇 빌더" /><Card><Empty>먼저 <Link to="../courses">내 강좌</Link>에서 강좌방을 개설해 주세요.</Empty></Card></>)
  }
  return (
    <>
      <PageHead title="강좌봇 빌더" desc="강의자료와 답변 규칙을 정해 두면, 승인된 학생이 질문할 때 이 규칙이 담긴 프롬프트를 복사해 각자 쓰는 AI에 넣습니다." />
      <Card>
        <div className="row">
          <label htmlFor="bcourse" className="small">강좌</label>
          <select id="bcourse" className="input select" value={course.id} onChange={e => { setCid(e.target.value); setStep(0); setDraft(null) }}>
            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {course.bot?.published && <span className="badge green">학생에게 공개 중</span>}
          {draft && <button className="btn primary" onClick={() => commit()}>바꾼 내용 저장</button>}
          {msg && <span className="small muted" role="status">{msg}</span>}
        </div>
        <ol className="steps">
          {BOT_STEPS.map((s, i) => (
            <li key={s} className="row" style={{ gap: 6 }}>
              <button className={i === step ? 'on' : ''} onClick={() => setStep(i)}>{i + 1} {s}</button>
              {i < BOT_STEPS.length - 1 && <span className="sep" aria-hidden="true">›</span>}
            </li>
          ))}
        </ol>

        {step === 0 && (
          <div className="stack">
            <p className="muted" style={{ margin: 0 }}>학생 프롬프트에 함께 들어갈 강의 핵심 내용(요약, 용어, 주차별 범위)을 붙여 넣으세요. 시험 정답이나 학생 개인정보는 넣지 마세요. 최대 2만 자.</p>
            <label className="sr-only" htmlFor="bmat">강의자료 내용</label>
            <textarea id="bmat" className="textarea" style={{ minHeight: 220 }} maxLength={20000} value={bot.materials || ''} onChange={e => save({ materials: e.target.value })} placeholder="예: 3주차 무릎관절 생체역학 - 굽힘 0~135도, 정상 보행 시 무릎 굽힘 최대 약 60도 …" />
            <span className="muted small">{(bot.materials || '').length.toLocaleString()} / 20,000자</span>
          </div>
        )}
        {step === 1 && (
          <fieldset className="stack" style={{ border: 'none', padding: 0, margin: 0 }}>
            <legend className="small" style={{ fontWeight: 500, marginBottom: 8 }}>답변 범위</legend>
            {[['materials', '강의자료 안에서만 답하기 (자료에 없으면 "자료에 없음"으로 답함)'], ['materials+general', '강의자료를 우선하고, 일반 지식은 출처를 구분해 덧붙이기']].map(([v, l]) => (
              <label key={v} className="list-item" style={{ cursor: 'pointer', justifyContent: 'flex-start' }}><input type="radio" name="scope" checked={bot.scope === v} onChange={() => save({ scope: v })} />{l}</label>
            ))}
          </fieldset>
        )}
        {step === 2 && (
          <div className="stack">
            <fieldset className="stack" style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend className="small" style={{ fontWeight: 500, marginBottom: 8 }}>과제·문제 질문에 대한 답변 방식</legend>
              {[['hint-first', '힌트부터 단계적으로 제시하고 정답은 바로 주지 않기'], ['explain', '풀이 과정을 설명하되 최종 답은 학생이 쓰게 하기'], ['answer', '정답과 해설을 바로 제시하기 (복습용 과목)']].map(([v, l]) => (
                <label key={v} className="list-item" style={{ cursor: 'pointer', justifyContent: 'flex-start' }}><input type="radio" name="hint" checked={bot.hint === v} onChange={() => save({ hint: v })} />{l}</label>
              ))}
            </fieldset>
            <div className="field"><label htmlFor="btone">말투</label><input id="btone" className="input" value={bot.tone} onChange={e => save({ tone: e.target.value })} /></div>
          </div>
        )}
        {step === 3 && (
          <div className="stack">
            <p className="muted">학생 입장에서 질문을 적어 보세요. 학생이 복사하게 될 프롬프트(정한 규칙 포함)를 미리 확인할 수 있습니다.</p>
            <ChatPanel task="coursebot" placeholder="예: 이번 주 과제 3번 답이 뭐예요?" context={[botRules(bot, course.name), bot.materials ? `[강의자료]\n${bot.materials}` : ''].filter(Boolean).join('\n\n')} />
          </div>
        )}
        {step === 4 && (
          <div className="stack">
            <ul className="list">
              <li><span>강의자료</span><span>{(bot.materials || '').length.toLocaleString()}자</span></li>
              <li><span>답변 범위</span><span>{bot.scope === 'materials' ? '자료 안에서만' : '자료 우선 + 일반 지식'}</span></li>
              <li><span>답변 방식</span><span>{{ 'hint-first': '힌트 우선', explain: '풀이 설명', answer: '정답 제시' }[bot.hint]}</span></li>
            </ul>
            <button className="btn primary" onClick={() => commit({ published: !bot.published })}>{bot.published ? '공개 중지' : '저장하고 승인된 학생에게 공개'}</button>
          </div>
        )}
      </Card>
    </>
  )
}

export function ItemGen() {
  const [form, setForm] = useState({ topic: '', type: '국가고시형 5지선다', level: '적용', count: 5 })
  const [out, setOut] = useState('')
  const [busy, setBusy] = useState(false)
  const set = k => e => setForm({ ...form, [k]: e.target.value })
  async function run(e) {
    e.preventDefault(); setBusy(true)
    setOut(buildPrompt('items', `다음 조건으로 문항을 만들어 주세요. 근거 강의자료는 함께 첨부합니다.\n범위: ${form.topic}\n유형: ${form.type}\n인지 수준: ${form.level}\n문항 수: ${form.count}`))
    setBusy(false)
  }
  return (
    <>
      <PageHead title="문항 출제" desc="출제 조건을 프롬프트로 만들어 드립니다. 강의자료와 함께 AI에 넣으면 정답·해설·근거 쪽수가 붙은 문항을 받습니다. 반드시 검토 후 사용하세요." />
      <div className="grid-2">
        <Card title="출제 조건">
          <form className="stack" onSubmit={run}>
            <div className="field"><label htmlFor="i-topic">출제 범위</label><input id="i-topic" className="input" value={form.topic} onChange={set('topic')} placeholder="예: 3~5주차 근골격계 해부학" /></div>
            <div className="row">
              <div className="field" style={{ flex: 1 }}><label htmlFor="i-type">유형</label><select id="i-type" className="input" value={form.type} onChange={set('type')}><option>국가고시형 5지선다</option><option>단답형</option><option>사례 기반 서술형</option></select></div>
              <div className="field" style={{ flex: 1 }}><label htmlFor="i-level">인지 수준</label><select id="i-level" className="input" value={form.level} onChange={set('level')}><option>기억·이해</option><option>적용</option><option>분석·평가</option></select></div>
              <div className="field" style={{ width: 100 }}><label htmlFor="i-count">문항 수</label><input id="i-count" type="number" min="1" max="30" className="input" value={form.count} onChange={set('count')} /></div>
            </div>
                        <button className="btn primary" disabled={busy}>프롬프트 만들기</button>
          </form>
        </Card>
        <Card title="AI에 붙여 넣을 프롬프트"><PromptOut text={out} empty="조건을 채우고 프롬프트 만들기를 누르세요. 강의자료 파일은 AI에 함께 첨부하세요." /></Card>
      </div>
    </>
  )
}

export function Training() {
  const [all, reload] = usePrograms()
  const [err, setErr] = useState('')
  const list = all.filter(p => p.audience === 'faculty' || p.audience === 'all')
  const toggle = p => act(() => api(p.my ? 'DELETE' : 'POST', `/programs/${p.id}/apply`), reload, setErr)
  return (
    <>
      <PageHead title="역량강화 과정" desc="AI대학혁신본부와 각 부서가 교수 대상으로 올린 워크숍·연수입니다. 프로그램 등록 화면에서 신청 대상을 '교수'로 정한 공고가 여기에 나타납니다." />
      {err && <div className="check warn" role="alert">{err}</div>}
      {list.length === 0 ? <Card><Empty>지금 모집 중인 교수 대상 과정이 없습니다.</Empty></Card> : (
        <div className="pg-grid">{list.map(p => {
          const [state] = programState(p)
          return (
            <ProgramCard key={p.id} program={p} preview={false}>
              {(!p.my || p.my.status === '신청') && <button className={p.my ? 'get-btn' : 'get-btn solid'} disabled={!p.my && state !== '모집 중'} onClick={() => toggle(p)}>{p.my ? '신청 취소' : '신청하기'}</button>}
              {p.my && <span className="small muted">{{ 신청: '심사 대기', 선정: '참여 확정', 수료: '수료', 미선정: '미선정' }[p.my.status]}</span>}
            </ProgramCard>
          )
        })}</div>
      )}
    </>
  )
}
