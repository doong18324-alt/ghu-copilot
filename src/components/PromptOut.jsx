import { CopyButton } from '../webapps/kit.jsx'

/* 만들어진 프롬프트를 보여 주고 복사하게 하는 상자 */
export default function PromptOut({ text, empty = '조건을 채우면 AI에 붙여 넣을 프롬프트가 여기에 만들어집니다.' }) {
  if (!text) return <p className="muted" style={{ margin: 0 }}>{empty}</p>
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row"><CopyButton text={text} label="프롬프트 복사" primary /></div>
      <pre className="output" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{text}</pre>
      <p className="muted small" style={{ margin: 0 }}>평소 쓰는 AI에 붙여 넣으세요. 결과는 반드시 확인한 뒤 사용하세요.</p>
    </div>
  )
}
