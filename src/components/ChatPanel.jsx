import { useState } from 'react'
import { buildPrompt } from '../lib/promptCopy.js'
import { findPII } from '../lib/privacy.js'
import { CopyButton } from '../webapps/kit.jsx'

/* 예전 채팅 칸 자리. 요청을 적으면 역할 규칙과 묶은 프롬프트를 만들어 복사합니다. */
export default function ChatPanel({ task = 'chat', placeholder = '요청 내용을 적으세요', context = '' }) {
  const [input, setInput] = useState('')
  const [open, setOpen] = useState(false)
  const text = input.trim() ? buildPrompt(task, input, context) : ''
  const pii = findPII(input)
  const id = `in-${task}`
  return (
    <div className="stack" style={{ gap: 12 }}>
      <label className="sr-only" htmlFor={id}>요청 내용</label>
      <textarea id={id} className="textarea" style={{ minHeight: 140 }} value={input} onChange={e => setInput(e.target.value)} placeholder={placeholder} />
      {pii.length > 0 && <div className="check warn">개인정보로 보이는 내용({pii.map(p => p.label).join(', ')})은 가린 상태로 복사됩니다.</div>}
      <div className="row">
        {text ? <CopyButton text={text} label="프롬프트 복사" primary /> : <button type="button" className="btn primary" disabled>프롬프트 복사</button>}
        <button type="button" className="btn" disabled={!text} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? '내용 닫기' : '내용 보기'}</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>복사한 프롬프트를 평소 쓰는 AI에 붙여 넣으세요. 역할에 맞는 규칙이 함께 들어갑니다. 결과는 반드시 확인한 뒤 사용하세요.</p>
      {open && text && <pre className="output" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{text}</pre>}
    </div>
  )
}
