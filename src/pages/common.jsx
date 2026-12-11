import { useState } from 'react'
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom'
import { useSession, homeOf } from '../lib/session.jsx'
import ChatPanel from '../components/ChatPanel.jsx'
import { Card, PageHead, Empty } from '../components/ui.jsx'
import { SITE } from '../config.js'
import { roleFromPath } from '../lib/store.js'
import { api, uploadFile, fileUrl } from '../lib/api.js'
import { useApi, act } from '../lib/useApi.js'
import jihu from '../assets/jihu.webp'

export function Hero({ title, desc, placeholder, chips = [] }) {
  const role = roleFromPath(useLocation().pathname)
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const go = text => text.trim() && nav(`/${role}/chat?q=${encodeURIComponent(text.trim())}`)
  return (
    <Card className="hero">
      <div className="hero-top">
        <div className="stack" style={{ gap: 10, flex: '1 1 320px' }}>
          <span className="jihu-tag">지후 AI에게 물어보기</span>
          <h1>{title}</h1>
          <p className="muted" style={{ fontSize: 15 }}>{desc}</p>
        </div>
        <img className="jihu-hero" src={jihu} alt="광주보건대학교 AI 캐릭터 지후" width="148" height="148" />
      </div>
      <form className="row" onSubmit={e => { e.preventDefault(); go(q) }}>
        <label className="sr-only" htmlFor="hero-ask">요청</label>
        <input id="hero-ask" className="input" style={{ flex: '1 1 320px', width: 'auto', minHeight: 52, fontSize: 15 }} placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} />
        <button className="btn primary" style={{ minHeight: 52 }}>보내기</button>
      </form>
      <div className="row" style={{ gap: 8 }}>
        {chips.map(c => <button key={c} type="button" className="chip" onClick={() => go(c)}>{c}</button>)}
      </div>
    </Card>
  )
}

export function TaskPage({ task, title, desc, placeholder, notes }) {
  const role = roleFromPath(useLocation().pathname)
  return (
    <>
      <PageHead title={title} desc={desc} />
      {notes && <Card title="이 기능이 하는 일">{notes}</Card>}
      <Card>
        <ChatPanel task={task} storageKey={`task:${role}:${task}`} placeholder={placeholder} />
      </Card>
    </>
  )
}

export function FilesPage() {
  const { mode } = useSession()
  const [list, reload] = useApi(mode === 'server' ? '/files' : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function add(e) {
    const files = [...e.target.files]
    e.target.value = ''
    setBusy(true); setErr('')
    for (const f of files) { try { await uploadFile(f) } catch (x) { setErr(`${f.name}: ${x.message}`) } }
    setBusy(false); reload()
  }
  const remove = f => window.confirm(`‘${f.name}’을 지울까요?`) && act(() => api('DELETE', `/files/${f.id}`), reload, setErr)
  if (mode !== 'server') {
    return (<><PageHead title="파일함" desc="내 계정에 파일을 보관하고 어디서든 내려받습니다." /><Card><Empty>파일함은 학교 서버에서 열었을 때 쓸 수 있습니다. 지금은 서버 없이 열린 미리보기입니다.</Empty></Card></>)
  }
  const files = list || []
  return (
    <>
      <PageHead title="파일함" desc="내 계정에만 보이는 파일 보관함입니다. 한 파일에 20MB까지 올릴 수 있습니다. 환자·학생 개인정보가 담긴 파일은 올리지 마세요." />
      <Card title="내 파일" action={<label className="btn soft" style={{ display: 'inline-flex', alignItems: 'center' }}>{busy ? '올리는 중' : '파일 올리기'}<input type="file" multiple className="sr-only" onChange={add} disabled={busy} /></label>}>
        {err && <div className="check warn" role="alert">{err}</div>}
        {files.length === 0 ? <Empty>올린 파일이 없습니다.</Empty> : (
          <ul className="list">
            {files.map(f => (
              <li key={f.id}><a href={fileUrl(f.id)}>{f.name}</a><span className="row" style={{ gap: 8 }}><span className="muted small">{(f.size / 1024).toFixed(0)} KB · {f.at.slice(0, 10)}</span><button className="btn" onClick={() => remove(f)}>삭제</button></span></li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

export function Login() {
  const { user, mode, login, signup } = useSession()
  const nav = useNavigate()
  const [tab, setTab] = useState('login')
  const [f, setF] = useState({ id: '', pw: '', pw2: '', name: '', role: 'student', dept: '', grade: '1', phone: '', email: '', consent: false })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = k => e => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  if (user) return <Navigate to={homeOf(user)} replace />
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (tab === 'signup' && f.pw !== f.pw2) return setErr('비밀번호 확인이 맞지 않습니다.')
    setBusy(true)
    try {
      const u = tab === 'login' ? await login(f.id.trim(), f.pw) : await signup({ ...f, id: f.id.trim() })
      nav(homeOf(u), { replace: true })
    } catch (e2) { setErr(e2.message) }
    setBusy(false)
  }
  const student = mode === 'local' ? f.role === 'student' : true
  return (
    <div className="login">
      <div className="card">
        <div className="row" style={{ gap: 12 }}>
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <div className="brand-name" style={{ color: 'var(--ink)' }}>{SITE.name}</div>
            <div className="slogan">{SITE.slogan}</div>
            <div className="muted small">{SITE.sub}</div>
          </div>
        </div>
        <div className="login-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'on' : ''} onClick={() => { setTab('login'); setErr('') }}>로그인</button>
          <button type="button" role="tab" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'on' : ''} onClick={() => { setTab('signup'); setErr('') }}>처음 가입</button>
        </div>
        <form className="stack login-form" style={{ gap: 12, textAlign: 'left' }} onSubmit={submit}>
          <div className="field"><label htmlFor="l-id">학번 또는 사번</label>
            <input id="l-id" className="input" inputMode="numeric" autoComplete="username" required value={f.id} onChange={set('id')} /></div>
          {tab === 'signup' && (
            <>
              <div className="field"><label htmlFor="l-name">이름</label><input id="l-name" className="input" autoComplete="name" required value={f.name} onChange={set('name')} /></div>
              {mode === 'local' && (
                <div className="field"><label htmlFor="l-role">구분 (미리보기 전용)</label>
                  <select id="l-role" className="input" value={f.role} onChange={set('role')}><option value="student">학생</option><option value="faculty">교수</option><option value="staff">직원</option></select></div>
              )}
              <div className="field"><label htmlFor="l-dept">{f.role === 'staff' ? '부서' : '학과'}</label>
                <input id="l-dept" className="input" placeholder={mode === 'server' ? '학교 명단에 있으면 자동으로 들어갑니다' : ''} value={f.dept} onChange={set('dept')} /></div>
              {student && (
                <div className="row">
                  <div className="field" style={{ flex: '0 0 110px' }}><label htmlFor="l-grade">학년{mode === 'server' ? ' (학생)' : ''}</label>
                    <select id="l-grade" className="input" value={f.grade} onChange={set('grade')}>{['1', '2', '3', '4'].map(g => <option key={g}>{g}</option>)}</select></div>
                  <div className="field" style={{ flex: 1 }}><label htmlFor="l-phone">전화번호{mode === 'server' ? ' (학생 필수)' : ''}</label>
                    <input id="l-phone" className="input" type="tel" autoComplete="tel" placeholder="010-0000-0000" value={f.phone} onChange={set('phone')} /></div>
                </div>
              )}
              <div className="field"><label htmlFor="l-email">이메일 (선택)</label><input id="l-email" className="input" type="email" autoComplete="email" value={f.email} onChange={set('email')} /></div>
            </>
          )}
          <div className="field"><label htmlFor="l-pw">비밀번호</label>
            <input id="l-pw" className="input" type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} required value={f.pw} onChange={set('pw')} /></div>
          {tab === 'signup' && (
            <>
              <div className="field"><label htmlFor="l-pw2">비밀번호 확인</label>
                <input id="l-pw2" className="input" type="password" autoComplete="new-password" required value={f.pw2} onChange={set('pw2')} />
                <span className="muted small">영문과 숫자를 섞어 8자 이상</span></div>
              <label className="consent"><input type="checkbox" checked={f.consent} onChange={set('consent')} />
                <span>개인정보 수집·이용에 동의합니다. 학번·사번, 이름, 학과(부서), 학년, 전화번호, 이메일을 GHU 바이탈 계정 관리와 프로그램 이수·마일리지 관리에 쓰고, 졸업·퇴직 또는 탈퇴 요청 시 지웁니다.</span></label>
            </>
          )}
          {err && <div className="check bad" role="alert">{err}</div>}
          <button className="btn primary" disabled={busy}>{busy ? '확인 중' : tab === 'login' ? '로그인' : '가입하고 시작하기'}</button>
          <p className="muted small" style={{ margin: 0 }}>{tab === 'login' ? '비밀번호를 잊었다면 AI대학혁신본부에 초기화를 요청해 주세요.' : mode === 'server' ? '학교에서 받은 학번·사번 명단에 있는 사람만 가입할 수 있습니다.' : '지금은 서버 없이 열린 미리보기입니다. 가입 정보는 이 브라우저에만 저장됩니다.'}</p>
        </form>
        <div className="login-links">
          <Link to="/home">홈페이지</Link>
          <Link to="/about">본부 소개</Link>
          <Link to="/news">성과 소식</Link>
          <Link to="/recruit">프로그램 모집</Link>
          <Link to="/market">앱마켓</Link>
        </div>
      </div>
    </div>
  )
}
