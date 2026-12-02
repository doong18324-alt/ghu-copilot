// 새 묶음 파일의 보기 순서를 섞어 정답 위치를 고르게 맞춘다. 순서가 의미 있는 보기(숫자·등급·단계)는 그대로 둔다.
import fs from 'fs'
const files = process.argv.slice(2)
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const ordered = o => o.filter(x => /^[\d0-9.,~\-–<>≥≤]|^[IVX]+$|단계|등급|시간|년|개월|회$|^약 /.test(x.trim())).length >= 2
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8')
  const mod = await import(process.cwd() + '/' + f + '?t=' + Date.now())
  const items = mod.default; const cnt = [0,0,0,0,0]
  const out = items.map(it => {
    let [s, q, o, a, e] = it
    if (!ordered(o) && !o.some(x => /모두|해당 없|위의/.test(x))) {
      const target = cnt.indexOf(Math.min(...cnt)); const ans = o[a-1]
      const rest = o.filter((_, i) => i !== a-1).sort(() => rnd() - 0.5)
      rest.splice(target, 0, ans); o = rest; a = target + 1
    }
    cnt[a-1]++; return [s, q, o, a, e]
  })
  const head = src.slice(0, src.indexOf('export default'))
  const body = out.map(it => '  ' + JSON.stringify(it) + ',').join('\n')
  fs.writeFileSync(f, head + 'export default [\n' + body + '\n]\n')
  console.log(f, out.length, cnt.join('/'))
}
