import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PROMPTS } from '../../server/prompts.js'
import { findPII, maskPII } from '../lib/privacy.js'
import { AppMark } from '../components/AppMark.jsx'

/* 바이탈 웹앱 공통 부품: 앱 머리말, 입력 칸, 선택 칩, 결과 상자, AI 프롬프트 복사 */

export function AppHeader({ app, children }) {
  return (
    <header className="wa-head">
      <AppMark app={app} size={60} />
      <div className="wa-head-text">
        <span className="wa-head-cat">{app.category}</span>
        <h1>{app.title}</h1>
        {children && <p>{children}</p>}
      </div>
    </header>
  )
}

export function Notice({ tone = 'warn', children }) {
  return <div className={`check ${tone}`} role="note"><div>{children}</div></div>
}

export function Field({ id, label, hint, required, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required && <span style={{ color: 'var(--red)' }}> *</span>}</label>
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </div>
  )
}

export function TextInput({ id, value, onChange, ...rest }) {
  return <input id={id} className="input" value={value} onChange={e => onChange(e.target.value)} {...rest} />
}

export function TextArea({ id, value, onChange, rows = 4, ...rest }) {
  return <textarea id={id} className="textarea" rows={rows} value={value} onChange={e => onChange(e.target.value)} {...rest} />
}

// options: [[값, 이름, 설명?]]. multi면 value는 배열입니다.
export function ChipGroup({ label, options, value, onChange, multi = false }) {
  const on = v => (multi ? value.includes(v) : value === v)
  const toggle = v => (multi ? onChange(on(v) ? value.filter(x => x !== v) : [...value, v]) : onChange(v))
  return (
    <div className="stack" style={{ gap: 8 }}>
      {label && <span className="small" style={{ fontWeight: 700, color: 'var(--muted)' }}>{label}{multi && ' (여러 개 선택)'}</span>}
      <div className="wa-chips" role="group" aria-label={label}>
        {options.map(([v, name, desc]) => (
          <button key={v} type="button" className={on(v) ? 'wa-chip on' : 'wa-chip'} aria-pressed={on(v)} onClick={() => toggle(v)}>
            <b>{name}</b>{desc && <span>{desc}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* 권한이 없는 환경 */ }
  const ta = document.createElement('textarea')
  ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
  document.body.appendChild(ta); ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  ta.remove()
  return ok
}

export function CopyButton({ text, label = '복사', primary = false }) {
  const [done, setDone] = useState('')
  return (
    <>
      <button type="button" className={primary ? 'btn primary app-open' : 'btn app-open'} onClick={async () => setDone((await copyText(text)) ? '복사했습니다' : '복사하지 못했습니다. 직접 선택해 복사하세요.')}>{label}</button>
      {done && <span className="small muted" role="status">{done}</span>}
    </>
  )
}

function download(text, name) {
  const blob = new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// 결과 문서: 제목, 본문(편집 가능), 글자 수, 복사·내려받기
/* 인쇄·PDF 저장: 새 창에 결과 문서를 깔끔한 서식으로 열고 인쇄 창을 띄웁니다(인쇄 창에서 'PDF로 저장' 선택). */
export function printDoc(title, text) {
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const w = window.open('', '_blank')
  if (!w) { alert('팝업이 막혀 인쇄 창을 열지 못했습니다. 브라우저에서 이 사이트의 팝업을 허용해 주세요.'); return }
  const today = new Date().toLocaleDateString('ko-KR')
  w.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page{size:A4;margin:18mm 16mm}body{font-family:'Pretendard','Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#111;line-height:1.7;font-size:11pt;margin:0}
    header{border-bottom:2px solid #111;padding-bottom:6px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:baseline}
    h1{font-size:16pt;margin:0}small{color:#666}pre{white-space:pre-wrap;word-break:keep-all;font-family:inherit;margin:0}
    footer{margin-top:18px;border-top:1px solid #ccc;padding-top:6px;font-size:8.5pt;color:#777}</style></head>
    <body><header><h1>${esc(title)}</h1><small>${today}</small></header><pre>${esc(text)}</pre>
    <footer>GHU 바이탈에서 만든 초안입니다. 사실관계와 규정은 담당자가 확인한 뒤 사용하세요.</footer>
    <script>window.onload=()=>{window.focus();window.print()}<\/script></body></html>`)
  w.document.close()
}

export function ResultDoc({ title, text, onChange, fileName = '초안.txt', extra }) {
  const len = text.length
  const noSpace = text.replace(/\s/g, '').length
  return (
    <section className="card wa-result">
      <div className="card-head"><h2>{title}</h2><span className="muted small">공백 포함 {len.toLocaleString()}자 · 제외 {noSpace.toLocaleString()}자</span></div>
      {onChange
        ? <textarea className="textarea wa-paper" value={text} onChange={e => onChange(e.target.value)} rows={Math.min(28, Math.max(8, text.split('\n').length + 1))} aria-label={`${title} 본문`} />
        : <pre className="wa-paper" tabIndex={0}>{text}</pre>}
      <div className="row">
        <CopyButton text={text} label="전체 복사" primary />
        <button type="button" className="btn app-open" onClick={() => download(text, fileName)}>텍스트 파일로 저장</button>
        <button type="button" className="btn app-open" onClick={() => printDoc(title, text)}>인쇄 / PDF 저장</button>
        {extra}
      </div>
    </section>
  )
}

/* AI 프롬프트 복사
   - 규칙으로 만든 초안과 입력값을 앱별 지침과 묶어 한 덩어리 프롬프트로 만듭니다.
   - 구성원이 각자 쓰는 AI(ChatGPT, Claude, Gemini 등)에 붙여 넣어 씁니다. 토큰 연결은 없습니다.
   - 개인정보로 보이는 내용은 가린 상태로만 복사합니다. */
const BASE_RULE = '당신은 광주보건대학교 구성원을 돕는 AI 도우미입니다. 한국어 존댓말로 답하고, 확실하지 않은 사실은 추측하지 말고 모른다고 말하세요.'

export function buildCopyPrompt(appId, prompt) {
  const rule = (PROMPTS[`app-${appId}`] || BASE_RULE).replace(' "지후"입니다', '입니다')
  return `[역할과 지켜야 할 규칙]\n${rule}\n\n[요청과 자료]\n${maskPII(prompt).trim()}`
}

export function AiRefine({ appId, prompt, note }) {
  const [open, setOpen] = useState(false)
  const pii = findPII(prompt)
  const text = prompt.trim() ? buildCopyPrompt(appId, prompt) : ''
  return (
    <section className="card wa-ai">
      <div className="card-head"><h2>AI에 붙여 넣을 프롬프트</h2></div>
      <p className="muted small" style={{ margin: 0 }}>{note ? `${note} ` : ''}아래 버튼으로 복사해 평소 쓰는 AI에 붙여 넣으세요. 결과는 반드시 확인한 뒤 사용하세요.</p>
      {pii.length > 0 && <Notice tone="bad">개인정보로 보이는 내용({pii.map(p => p.label).join(', ')})은 가린 상태로 복사됩니다.</Notice>}
      <div className="row">
        <CopyButton text={text} label="프롬프트 복사" primary />
        <button type="button" className="btn" disabled={!text} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? '내용 닫기' : '내용 보기'}</button>
      </div>
      {open && text && <pre className="wa-prompt" style={{ whiteSpace: 'pre-wrap', margin: 0, fontSize: 13 }}>{text}</pre>}
    </section>
  )
}

export function BackToMarket() {
  return <Link to="/market" className="small" style={{ fontWeight: 700, textDecoration: 'none' }}>← 앱마켓</Link>
}
