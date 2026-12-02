const { JOBS } = await import(process.argv[2])
const norm = t => t.replace(/\s+/g, '')
let total = 0, bad = 0
for (const j of JOBS) {
  const ids = j.subjects.map(s => s[0]); const seen = new Set(); const pos = [0,0,0,0,0]; const per = {}
  for (const it of j.items) {
    const [s, q, o, a, e] = it
    if (!ids.includes(s) || !Array.isArray(o) || o.length !== 5 || !(a >= 1 && a <= 5) || !e || new Set(o).size !== 5) { console.log('BAD', j.id, q); bad++ }
    if (seen.has(norm(q))) { console.log('DUP', j.id, q); bad++ }
    seen.add(norm(q)); pos[a-1]++; per[s] = (per[s]||0)+1
  }
  total += j.items.length
  console.log(j.name.padEnd(10), String(j.items.length).padStart(4), JSON.stringify(per), 'ans', pos.join('/'))
}
console.log('total', total, 'bad', bad)
