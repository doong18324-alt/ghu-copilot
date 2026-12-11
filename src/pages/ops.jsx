import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, PageHead, Empty } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { useApi, act } from '../lib/useApi.js'
import { useSession } from '../lib/session.jsx'
import { ROLE_NAMES } from '../core/core.js'

/* 운영 화면: 마일리지, 스터디룸 운영, 학과 CBT 문항, 내 계정, 관리자 */

function downloadCsv(rows, name) {
  const esc = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }
  const blob = new Blob(['﻿' + rows.map(r => r.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const WEIGHTS = [0, 0.5, 1, 1.5, 2, 3, 4, 5]

/* ── 마일리지 대시보드: 행은 학생, 열은 프로그램, 칸은 수료 횟수. 합계 = 횟수 × 가중치 ── */
export function Mileage() {
  const { user } = useSession()
  const [data, reload] = useApi('/mileage')
  const [dept, setDept] = useState('')
  const [grade, setGrade] = useState('')
  const [q, setQ] = useState('')
  const [onlyDone, setOnlyDone] = useState(true)
  const [err, setErr] = useState('')
  const canEdit = user.role === 'faculty' || user.role === 'admin'
  const rows = useMemo(() => {
    if (!data) return []
    const total = s => data.programs.reduce((n, p) => n + (s.counts[p] || 0) * (data.weights[p] ?? 1), 0)
    return data.students
      .map(s => ({ ...s, n: Object.values(s.counts).reduce((a, b) => a + b, 0), total: total(s) }))
      .filter(s => (!dept || s.dept === dept) && (!grade || s.grade === grade) && (!q || s.name.includes(q) || s.id.includes(q)) && (!onlyDone || s.n > 0))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ko'))
  }, [data, dept, grade, q, onlyDone])
  if (!data) return <PageHead title="마일리지 대시보드" desc={err || '불러오는 중입니다.'} />
  const depts = [...new Set(data.students.map(s => s.dept).filter(Boolean))].sort()
  const setW = (name, w) => act(() => api('PUT', `/mileage/weights/${encodeURIComponent(name)}`, { w: Number(w) }), reload, setErr)
  const fmt = n => +n.toFixed(2)
  function exportCsv() {
    const head = ['학번', '이름', '학과', '학년', ...data.programs, '이수 합계', '마일리지']
    const wrow = ['', '', '', '가중치', ...data.programs.map(p => data.weights[p] ?? 1), '', '']
    downloadCsv([head, wrow, ...rows.map(s => [s.id, s.name, s.dept, s.grade, ...data.programs.map(p => s.counts[p] || 0), s.n, fmt(s.total)])], `마일리지_${new Date().toISOString().slice(0, 10)}.csv`)
  }
  return (
    <>
      <PageHead title="마일리지 대시보드" desc="담당자가 수료 처리한 프로그램 횟수를 학생별로 모았습니다. 마일리지는 프로그램별 횟수에 가중치를 곱해 더한 값입니다. 교수는 누구나 가중치를 조정할 수 있고, 모든 변경은 아래 기록에 남습니다." />
      <Card>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="field" style={{ flex: '0 0 200px' }}><label htmlFor="m-dept">학과</label>
            <select id="m-dept" className="input" value={dept} onChange={e => setDept(e.target.value)}><option value="">전체</option>{depts.map(d => <option key={d}>{d}</option>)}</select></div>
          <div className="field" style={{ flex: '0 0 110px' }}><label htmlFor="m-grade">학년</label>
            <select id="m-grade" className="input" value={grade} onChange={e => setGrade(e.target.value)}><option value="">전체</option>{['1', '2', '3', '4'].map(g => <option key={g}>{g}</option>)}</select></div>
          <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor="m-q">이름·학번</label>
            <input id="m-q" className="input" value={q} onChange={e => setQ(e.target.value)} /></div>
          <label className="row small" style={{ gap: 6, minHeight: 44 }}><input type="checkbox" checked={onlyDone} onChange={e => setOnlyDone(e.target.checked)} style={{ width: 18, height: 18 }} />이수 기록 있는 학생만</label>
          <button className="btn" onClick={exportCsv} disabled={rows.length === 0}>엑셀로 내려받기</button>
        </div>
        {err && <div className="check warn" role="alert">{err}</div>}
        {data.programs.length === 0 ? <Empty>아직 등록된 프로그램이 없습니다.</Empty> : (
          <div className="table-wrap mileage-table">
            <table>
              <thead>
                <tr><th scope="col">학번</th><th scope="col">이름</th><th scope="col">학과</th><th scope="col">학년</th>
                  {data.programs.map(p => <th key={p} scope="col" className="num">{p}</th>)}
                  <th scope="col" className="num">마일리지</th></tr>
                <tr className="weights"><td colSpan={4} className="small muted">가중치</td>
                  {data.programs.map(p => (
                    <td key={p} className="num">{canEdit
                      ? <select aria-label={`${p} 가중치`} className="input select" value={data.weights[p] ?? 1} onChange={e => setW(p, e.target.value)}>{[...new Set([...WEIGHTS, data.weights[p] ?? 1])].sort((a, b) => a - b).map(w => <option key={w} value={w}>×{w}</option>)}</select>
                      : <b>×{data.weights[p] ?? 1}</b>}</td>
                  ))}<td /></tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={data.programs.length + 5}><Empty>조건에 맞는 학생이 없습니다.</Empty></td></tr> : rows.map(s => (
                  <tr key={s.id}><td>{s.id}</td><td>{s.name}</td><td>{s.dept}</td><td>{s.grade}</td>
                    {data.programs.map(p => <td key={p} className="num">{s.counts[p] || ''}</td>)}
                    <td className="num"><b>{fmt(s.total)}</b></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small" style={{ margin: 0 }}>학생 {rows.length}명 표시 · 같은 이름의 프로그램은 한 열로 모아 셉니다.</p>
      </Card>
      <Card title="가중치 변경 기록">
        {data.log.length === 0 ? <Empty>아직 바뀐 가중치가 없습니다. 처음에는 모든 프로그램이 ×1입니다.</Empty> : (
          <ul className="list">{data.log.map((l, i) => <li key={i}><span>{l.name} <b>×{l.old} → ×{l.new}</b></span><span className="muted small">{l.byName} · {l.at.slice(0, 16).replace('T', ' ')}</span></li>)}</ul>
        )}
      </Card>
    </>
  )
}

/* ── 스터디룸 운영(직원): 방과 시간대를 열고, 날짜별 예약 현황을 봅니다 ── */
const DAY = ['일', '월', '화', '수', '목', '금', '토']
const kst = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)

export function RoomAdmin() {
  const [date, setDate] = useState(kst())
  const [data, reload] = useApi('/rooms', { date })
  const [err, setErr] = useState('')
  const blank = { name: '', place: '', from: '09', to: '18', days: [1, 2, 3, 4, 5], perDay: 2 }
  const [f, setF] = useState(blank)
  const slotsOf = (a, b) => Array.from({ length: Math.max(0, Number(b) - Number(a)) }, (_, i) => `${String(Number(a) + i).padStart(2, '0')}:00`)
  async function add(e) {
    e.preventDefault()
    const r = await act(() => api('POST', '/rooms', { name: f.name, place: f.place, slots: slotsOf(f.from, f.to), days: f.days, perDay: f.perDay }), reload, setErr)
    if (r) setF(blank)
  }
  const upd = (r, body) => act(() => api('PUT', `/rooms/${r.id}`, body), reload, setErr)
  const cancel = (r, slot) => window.confirm(`${r.name} ${date} ${slot} 예약을 취소할까요?`) && act(() => api('DELETE', `/rooms/${r.id}/reserve`, { date, slot }), reload, setErr)
  const remove = r => window.confirm(`‘${r.name}’을 지울까요? 예약 기록도 지워집니다.`) && act(() => api('DELETE', `/rooms/${r.id}`), reload, setErr)
  const rooms = data?.rooms || []
  return (
    <>
      <PageHead title="스터디룸 운영" desc="방과 운영 시간을 열어 두면 학생이 직접 예약합니다. 담당 직원은 날짜별 예약 현황을 확인하고, 필요하면 예약을 취소합니다." />
      <Card title="스터디룸 열기">
        <form className="stack" style={{ gap: 12 }} onSubmit={add}>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor="r-name">방 이름</label><input id="r-name" className="input" required placeholder="예: 스터디룸 A" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
            <div className="field" style={{ flex: '1 1 180px' }}><label htmlFor="r-place">위치</label><input id="r-place" className="input" placeholder="예: 도서관 3층" value={f.place} onChange={e => setF({ ...f, place: e.target.value })} /></div>
            <div className="field" style={{ flex: '0 0 100px' }}><label htmlFor="r-from">시작</label><select id="r-from" className="input" value={f.from} onChange={e => setF({ ...f, from: e.target.value })}>{Array.from({ length: 16 }, (_, i) => String(i + 7).padStart(2, '0')).map(h => <option key={h}>{h}</option>)}</select></div>
            <div className="field" style={{ flex: '0 0 100px' }}><label htmlFor="r-to">끝</label><select id="r-to" className="input" value={f.to} onChange={e => setF({ ...f, to: e.target.value })}>{Array.from({ length: 16 }, (_, i) => String(i + 8).padStart(2, '0')).map(h => <option key={h}>{h}</option>)}</select></div>
            <div className="field" style={{ flex: '0 0 130px' }}><label htmlFor="r-per">1인 하루 한도</label><select id="r-per" className="input" value={f.perDay} onChange={e => setF({ ...f, perDay: Number(e.target.value) })}>{[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}시간</option>)}</select></div>
          </div>
          <div className="row" style={{ gap: 6 }}><span className="small" style={{ fontWeight: 600 }}>운영 요일</span>
            {DAY.map((d, i) => <button key={d} type="button" className={f.days.includes(i) ? 'chip on' : 'chip'} aria-pressed={f.days.includes(i)} onClick={() => setF({ ...f, days: f.days.includes(i) ? f.days.filter(x => x !== i) : [...f.days, i].sort() })}>{d}</button>)}</div>
          <div><button className="btn primary">열기</button></div>
        </form>
        {err && <div className="check warn" role="alert">{err}</div>}
      </Card>
      <Card title="예약 현황" action={<input type="date" className="input" aria-label="날짜" style={{ width: 180 }} value={date} onChange={e => setDate(e.target.value)} />}>
        {rooms.length === 0 ? <Empty>연 스터디룸이 없습니다.</Empty> : rooms.map(r => (
          <div key={r.id} className="stack room-admin" style={{ gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>{r.name}{r.place ? ` · ${r.place}` : ''} <span className="muted small">{(r.days || []).map(d => DAY[d]).join('')} · 하루 {r.perDay || 2}시간 · 예약 {r.booked.length}/{r.slots.length}</span></b>
              <span className="row" style={{ gap: 6 }}>
                {!r.openToday && <span className="badge">{r.open ? '이 날 운영 안 함' : '운영 중지'}</span>}
                <button className="btn" onClick={() => upd(r, { open: !r.open })}>{r.open ? '운영 중지' : '다시 열기'}</button>
                <button className="btn" onClick={() => remove(r)}>삭제</button>
              </span>
            </div>
            <div className="table-wrap"><table>
              <tbody>{r.slots.map(s => { const b = r.booked.find(x => x.slot === s); return (
                <tr key={s}><td style={{ width: 80 }}>{s}</td><td>{b ? `${b.name} (${b.uid}${b.dept ? ` · ${b.dept}` : ''})` : <span className="muted">비어 있음</span>}</td>
                  <td style={{ width: 90 }}>{b && <button className="btn" style={{ minHeight: 32, padding: '0 10px' }} onClick={() => cancel(r, s)}>취소</button>}</td></tr>) })}</tbody>
            </table></div>
          </div>
        ))}
      </Card>
    </>
  )
}

/* ── 내 계정 ── */
export function Account() {
  const { user, setUser } = useSession()
  const [f, setF] = useState({ phone: user.phone || '', email: user.email || '', grade: user.grade || '' })
  const [pw, setPw] = useState({ old: '', pw: '', pw2: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  async function save(e) {
    e.preventDefault()
    const u = await act(() => api('PUT', '/me', f), null, setErr)
    if (u) { setUser(u); setMsg('저장했습니다.') }
  }
  async function change(e) {
    e.preventDefault()
    if (pw.pw !== pw.pw2) return setErr('새 비밀번호 확인이 맞지 않습니다.')
    const r = await act(() => api('PUT', '/me/password', { old: pw.old, pw: pw.pw }), null, setErr)
    if (r) { setPw({ old: '', pw: '', pw2: '' }); setUser({ ...user, mustChange: false }); setMsg('비밀번호를 바꿨습니다.') }
  }
  return (
    <>
      <PageHead title="내 계정" desc="학번·사번, 이름, 학과(부서)는 학교 명단 기준이라 여기서 바꿀 수 없습니다. 틀렸다면 관리자에게 알려 주세요." />
      {msg && <div className="check ok" role="status">{msg}</div>}
      {err && <div className="check warn" role="alert">{err}</div>}
      <div className="grid-2">
        <Card title="기본 정보">
          <ul className="list">
            <li><span>학번·사번</span><b>{user.id}</b></li>
            <li><span>이름</span><b>{user.name}</b></li>
            <li><span>구분</span><b>{ROLE_NAMES[user.role]}</b></li>
            <li><span>{user.role === 'staff' ? '부서' : '학과'}</span><b>{user.dept || '-'}</b></li>
          </ul>
          <form className="stack" style={{ gap: 12 }} onSubmit={save}>
            {user.role === 'student' && <div className="field"><label htmlFor="a-grade">학년</label><select id="a-grade" className="input" value={f.grade} onChange={e => setF({ ...f, grade: e.target.value })}>{['1', '2', '3', '4'].map(g => <option key={g}>{g}</option>)}</select></div>}
            <div className="field"><label htmlFor="a-phone">전화번호</label><input id="a-phone" className="input" type="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></div>
            <div className="field"><label htmlFor="a-email">이메일</label><input id="a-email" className="input" type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></div>
            <div><button className="btn primary">저장</button></div>
          </form>
        </Card>
        <Card title="비밀번호 바꾸기">
          <form className="stack" style={{ gap: 12 }} onSubmit={change}>
            <div className="field"><label htmlFor="p-old">지금 비밀번호</label><input id="p-old" className="input" type="password" autoComplete="current-password" required value={pw.old} onChange={e => setPw({ ...pw, old: e.target.value })} /></div>
            <div className="field"><label htmlFor="p-new">새 비밀번호</label><input id="p-new" className="input" type="password" autoComplete="new-password" required value={pw.pw} onChange={e => setPw({ ...pw, pw: e.target.value })} /><span className="muted small">영문과 숫자를 섞어 8자 이상</span></div>
            <div className="field"><label htmlFor="p-new2">새 비밀번호 확인</label><input id="p-new2" className="input" type="password" autoComplete="new-password" required value={pw.pw2} onChange={e => setPw({ ...pw, pw2: e.target.value })} /></div>
            <div><button className="btn primary">바꾸기</button></div>
          </form>
        </Card>
      </div>
    </>
  )
}

/* ── 관리자 ── */
export function AdminHome() {
  const [st] = useApi('/admin/stats')
  const { mode } = useSession()
  const tiles = st ? [['가입 계정', st.users, 'blue'], ['학생', st.student, 'amber'], ['교수', st.faculty, 'green'], ['직원', st.staff, 'blue'], ['프로그램', st.programs, 'green'], ['수료 처리', st.completed, 'amber'], ['승인 대기 글', st.pending, 'red']] : []
  return (
    <>
      <PageHead title="운영 대시보드" desc={mode === 'server' ? '학교 서버에 저장된 실제 현황입니다.' : '서버 없이 열린 미리보기입니다. 숫자는 이 브라우저에 만든 계정 기준입니다.'} />
      <Card>
        <div className="stat-row">{tiles.map(([l, n, t]) => <div key={l} className="stat" style={{ background: `var(--${t}-soft)` }}><b>{n}</b><span>{l}</span></div>)}</div>
      </Card>
      <div className="grid">
        <Card title="성과 소식 승인" action={<Link to="approvals" className="small">바로 가기</Link>}><p className="muted" style={{ margin: 0 }}>구성원이 올린 AI 활용 실적을 확인하고 승인하면 공개 성과 소식에 실립니다.</p></Card>
        <Card title="학번·사번 명단" action={<Link to="roster" className="small">바로 가기</Link>}><p className="muted" style={{ margin: 0 }}>학교에서 받은 명단을 올리면, 명단에 있는 사람만 가입할 수 있습니다.</p></Card>
        <Card title="계정 관리" action={<Link to="users" className="small">바로 가기</Link>}><p className="muted" style={{ margin: 0 }}>비밀번호 초기화, 사용 중지, 역할 변경을 합니다.</p></Card>
      </div>
    </>
  )
}

export function Approvals() {
  const [data, reload] = useApi('/ach')
  const [err, setErr] = useState('')
  const [tab, setTab] = useState('대기')
  const list = (data || []).filter(x => x.status === tab)
  const decide = (x, ok) => act(() => api('POST', `/ach/${x.id}/decide`, { ok }), reload, setErr)
  return (
    <>
      <PageHead title="성과 소식 승인" desc="승인한 글만 공개 '성과 소식'과 구성원 화면에 보입니다. 반려하면 올린 사람에게 반려로 표시됩니다." />
      <div className="row" style={{ gap: 8 }}>{['대기', '승인', '반려'].map(t => <button key={t} type="button" className={tab === t ? 'chip on' : 'chip'} aria-pressed={tab === t} onClick={() => setTab(t)}>{t} {(data || []).filter(x => x.status === t).length}</button>)}</div>
      {err && <div className="check warn" role="alert">{err}</div>}
      {list.length === 0 ? <Card><Empty>{tab} 글이 없습니다.</Empty></Card> : list.map(x => (
        <Card key={x.id} title={x.title} action={<span className="muted small">{x.author} · {ROLE_NAMES[x.role]} · {x.dept} · {(x.created || '').slice(0, 10)}</span>}>
          {x.photo && <img src={x.photo} alt={x.caption || x.title} style={{ width: '100%', maxWidth: 520, borderRadius: 14 }} />}
          {x.summary && <p style={{ margin: 0, fontWeight: 600 }}>{x.summary}</p>}
          <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{x.desc}</p>
          <div className="row">
            {x.status !== '승인' && <button className="btn primary" onClick={() => decide(x, true)}>승인</button>}
            {x.status !== '반려' && <button className="btn" onClick={() => decide(x, false)}>{x.status === '승인' ? '게시 내리기' : '반려'}</button>}
            {x.status === '승인' && <Link className="small" to={`/news/${x.id}`}>기사 보기</Link>}
          </div>
        </Card>
      ))}
    </>
  )
}

function parseRoster(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).map(l => l.split(/,|\t/).map(c => c.trim().replace(/^"|"$/g, ''))).filter(r => r.some(Boolean))
  if (lines.length && /학번|사번|아이디|id/i.test(lines[0][0])) lines.shift()
  return lines.map(([id, name, role, dept]) => ({ id, name, role, dept }))
}

export function Roster() {
  const [data, reload] = useApi('/admin/roster')
  const [text, setText] = useState('')
  const [replace, setReplace] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  async function upload(rows) {
    if (rows.length === 0) return setErr('올릴 행이 없습니다.')
    if (replace && !window.confirm('기존 명단을 모두 지우고 새로 올립니다. 이미 가입한 계정은 그대로 남습니다. 계속할까요?')) return
    const r = await act(() => api('POST', '/admin/roster', { rows, replace }), reload, setErr)
    if (r) { setMsg(`${r.added}명을 올렸습니다.${r.skipped ? ` 형식이 맞지 않은 ${r.skipped}행은 건너뛰었습니다.` : ''}`); setText('') }
  }
  const list = (data || []).filter(r => !q || r.name.includes(q) || r.id.includes(q) || (r.dept || '').includes(q))
  return (
    <>
      <PageHead title="학번·사번 명단" desc="이 명단에 있는 학번·사번만 가입할 수 있고, 가입할 때 이름이 명단과 같아야 합니다. 구분(학생·교수·직원)과 학과(부서)도 명단을 따릅니다." />
      <Card title="명단 올리기">
        <p className="muted small" style={{ margin: 0 }}>엑셀에서 &lsquo;학번·사번, 이름, 구분, 학과(부서)&rsquo; 네 열을 CSV로 저장해 올리거나, 그대로 복사해 아래 칸에 붙여 넣으세요. 구분은 학생·교수·직원 가운데 하나입니다.</p>
        <textarea className="textarea" aria-label="명단 붙여 넣기" style={{ minHeight: 140 }} placeholder={'20270001\t홍길동\t학생\t물리치료학과\n24001\t김교수\t교수\t간호학과'} value={text} onChange={e => setText(e.target.value)} />
        <div className="row">
          <button className="btn primary" disabled={!text.trim()} onClick={() => upload(parseRoster(text))}>붙여 넣은 명단 올리기</button>
          <label className="btn" style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>CSV 파일 선택<input type="file" accept=".csv,.txt,text/csv" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(parseRoster(await f.text())) }} /></label>
          <label className="row small" style={{ gap: 6 }}><input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} style={{ width: 18, height: 18 }} />기존 명단 바꾸기</label>
        </div>
        {msg && <div className="check ok" role="status">{msg}</div>}
        {err && <div className="check warn" role="alert">{err}</div>}
      </Card>
      <Card title={`명단 ${data?.length ?? 0}명 · 가입 ${data?.filter(r => r.joined).length ?? 0}명`} action={<input className="input" aria-label="명단 검색" placeholder="이름·학번·학과 검색" style={{ width: 220 }} value={q} onChange={e => setQ(e.target.value)} />}>
        {list.length === 0 ? <Empty>명단이 비어 있습니다.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">학번·사번</th><th scope="col">이름</th><th scope="col">구분</th><th scope="col">학과·부서</th><th scope="col">가입</th></tr></thead>
            <tbody>{list.slice(0, 500).map(r => <tr key={r.id}><td>{r.id}</td><td>{r.name}</td><td>{ROLE_NAMES[r.role]}</td><td>{r.dept}</td><td>{r.joined ? <span className="badge green">가입</span> : <span className="muted small">미가입</span>}</td></tr>)}</tbody>
          </table></div>
        )}
        {list.length > 500 && <p className="muted small">앞의 500명만 표시합니다. 검색으로 좁혀 주세요.</p>}
      </Card>
    </>
  )
}

export function Users() {
  const [data, reload] = useApi('/admin/users')
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [err, setErr] = useState('')
  const [temp, setTemp] = useState(null)
  const list = (data || []).filter(u => (!role || u.role === role) && (!q || u.name.includes(q) || u.id.includes(q) || (u.dept || '').includes(q)))
  const upd = (u, body) => act(() => api('PUT', `/admin/users/${u.id}`, body), reload, setErr)
  async function reset(u) {
    if (!window.confirm(`${u.name}(${u.id})의 비밀번호를 임시 비밀번호로 바꿀까요?`)) return
    const r = await act(() => api('POST', `/admin/users/${u.id}/reset`), reload, setErr)
    if (r) setTemp({ id: u.id, name: u.name, pw: r.temp })
  }
  return (
    <>
      <PageHead title="계정 관리" desc="비밀번호를 잊은 구성원은 여기서 임시 비밀번호를 만들어 직접 알려 주세요. 임시 비밀번호로 로그인하면 새 비밀번호로 바꾸라는 안내가 뜹니다." />
      {temp && <div className="check ok" role="status">{temp.name}({temp.id})의 임시 비밀번호: <b>{temp.pw}</b> · 이 화면을 벗어나면 다시 볼 수 없습니다.</div>}
      {err && <div className="check warn" role="alert">{err}</div>}
      <Card action={<span className="row" style={{ gap: 8 }}>
        <select className="input select" aria-label="구분" style={{ width: 'auto' }} value={role} onChange={e => setRole(e.target.value)}><option value="">전체</option>{Object.entries(ROLE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="input" aria-label="계정 검색" placeholder="이름·학번·학과 검색" style={{ width: 220 }} value={q} onChange={e => setQ(e.target.value)} /></span>} title={`가입 계정 ${list.length}명`}>
        {list.length === 0 ? <Empty>해당 계정이 없습니다.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">학번·사번</th><th scope="col">이름</th><th scope="col">구분</th><th scope="col">학과·부서</th><th scope="col">학년</th><th scope="col">전화</th><th scope="col">가입일</th><th scope="col">관리</th></tr></thead>
            <tbody>{list.slice(0, 500).map(u => (
              <tr key={u.id} style={u.disabled ? { opacity: 0.5 } : null}>
                <td>{u.id}</td><td>{u.name}</td>
                <td><select className="input select" aria-label={`${u.name} 구분`} style={{ minHeight: 34, width: 'auto' }} value={u.role} onChange={e => upd(u, { role: e.target.value })}>{Object.entries(ROLE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                <td>{u.dept}</td><td>{u.grade}</td><td>{u.phone}</td><td>{(u.created || '').slice(0, 10)}</td>
                <td className="row" style={{ gap: 6 }}>
                  <button className="btn" style={{ minHeight: 32, padding: '0 10px' }} onClick={() => reset(u)}>비밀번호 초기화</button>
                  <button className="btn" style={{ minHeight: 32, padding: '0 10px' }} onClick={() => upd(u, { disabled: !u.disabled })}>{u.disabled ? '다시 사용' : '사용 중지'}</button>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  )
}
