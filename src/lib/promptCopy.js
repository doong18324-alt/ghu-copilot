import { PROMPTS } from '../../server/prompts.js'
import { maskPII } from './privacy.js'

/* 메뉴 화면과 웹앱이 함께 쓰는 프롬프트 만들기.
   토큰 연결 없이 각자 쓰는 AI(ChatGPT, Claude, Gemini 등)에 붙여 넣는 방식입니다. */
const BASE = '당신은 광주보건대학교 구성원을 돕는 AI 도우미입니다. 한국어 존댓말로 답하고, 확실하지 않은 사실은 추측하지 말고 모른다고 말하세요.'

export function ruleFor(task) {
  return (PROMPTS[task] || BASE).replace(' "지후"입니다', '입니다')
}

export function buildPrompt(task, request, context = '') {
  const parts = [`[역할과 지켜야 할 규칙]\n${ruleFor(task)}`]
  if (context && context.trim()) parts.push(`[참고 자료]\n${maskPII(context).trim()}`)
  parts.push(`[요청]\n${maskPII(request).trim()}`)
  return parts.join('\n\n')
}

const HINT = { 'hint-first': '과제·문제 질문에는 정답을 바로 주지 말고 힌트를 단계적으로 제시합니다.', explain: '풀이 과정을 설명하되 최종 답은 학생이 직접 쓰게 합니다.', answer: '정답과 해설을 바로 제시합니다(복습용 과목).' }

/* 교수가 강좌봇에 정한 규칙을 문장으로 */
export function botRules(bot = {}, courseName = '') {
  const lines = []
  if (courseName) lines.push(`강좌: ${courseName}`)
  lines.push(bot.scope === 'materials' ? '답변 범위: 담당 교수가 제공한 강의자료 안에서만 답하고, 자료에 없으면 없다고 말합니다.' : '답변 범위: 강의자료를 우선하되 일반 지식도 쓸 수 있습니다. 일반 지식으로 답한 부분은 구분해 밝힙니다.')
  lines.push(`답변 방식: ${HINT[bot.hint] || HINT['hint-first']}`)
  if (bot.tone) lines.push(`말투: ${bot.tone}`)
  return lines.join('\n')
}
