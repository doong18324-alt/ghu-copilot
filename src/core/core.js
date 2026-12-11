/* GHU 바이탈 업무 규칙(서버와 브라우저가 함께 씁니다).
   저장소(store)와 비밀번호 함수(hash, verify)만 바꿔 끼우면 학교 서버(SQLite)와
   브라우저 미리보기(localStorage)가 같은 규칙으로 움직입니다. */

export const ROLE_NAMES = { student: '학생', faculty: '교수', staff: '직원', admin: '관리자' }
const STATUS = ['신청', '선정', '수료', '미선정']

const now = () => new Date().toISOString()
const kstDate = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
const fail = (status, message) => { throw new ApiError(status, message) }
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max)

export function publicUser(u) {
  if (!u) return null
  const { pw, ...rest } = u
  return rest
}

export function createCore({ store, hash, verify, adminIds = ['24032'], openSignup = false }) {
  const ADMINS = new Set(adminIds.map(String))
  const isAdmin = u => !!u && (u.role === 'admin' || ADMINS.has(String(u.id)))
  const isFaculty = u => !!u && (u.role === 'faculty' || isAdmin(u))
  const isStaff = u => !!u && (u.role === 'staff' || isAdmin(u))
  const need = (ok, msg = '권한이 없습니다') => { if (!ok) fail(403, msg) }

  /* ── 계정 ── */
  async function signup(b) {
    const id = str(b.id, 20)
    const name = str(b.name, 30)
    if (!/^[0-9A-Za-z]{3,20}$/.test(id)) fail(400, '학번 또는 사번을 정확히 입력해 주세요.')
    if (!name) fail(400, '이름을 입력해 주세요.')
    if (await store.get('users', id)) fail(409, '이미 가입한 학번·사번입니다. 비밀번호를 잊었다면 관리자에게 초기화를 요청해 주세요.')
    const pw = String(b.pw || '')
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) fail(400, '비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.')
    if (!b.consent) fail(400, '개인정보 수집·이용에 동의해야 가입할 수 있습니다.')
    let role, dept
    const roster = await store.get('roster', id)
    if (ADMINS.has(id)) {
      role = 'admin'; dept = str(b.dept, 40) || roster?.dept || ''
    } else if (roster) {
      if (roster.name && roster.name !== name) fail(400, '명단의 이름과 다릅니다. 학교에 등록된 이름으로 입력해 주세요.')
      role = roster.role; dept = roster.dept || str(b.dept, 40)
    } else if (openSignup) {
      role = ['student', 'faculty', 'staff'].includes(b.role) ? b.role : 'student'; dept = str(b.dept, 40)
    } else {
      fail(403, '학교에서 받은 명단에 없는 학번·사번입니다. 소속 학과나 부서에 확인해 주세요.')
    }
    const u = {
      id, name, role, dept,
      grade: role === 'student' ? str(b.grade, 2) : '',
      phone: str(b.phone, 20), email: str(b.email, 80),
      pw: await hash(pw), consentAt: now(), created: now(), disabled: false,
    }
    if (role === 'student' && (!u.grade || !u.phone)) fail(400, '학년과 전화번호를 입력해 주세요.')
    if (!u.dept) fail(400, role === 'staff' ? '부서를 입력해 주세요.' : '학과를 입력해 주세요.')
    await store.put('users', id, u)
    return publicUser(u)
  }

  async function login(b) {
    const u = await store.get('users', str(b.id, 20))
    if (!u || !(await verify(String(b.pw || ''), u.pw))) fail(401, '학번·사번 또는 비밀번호가 맞지 않습니다.')
    if (u.disabled) fail(403, '사용이 중지된 계정입니다. 관리자에게 문의해 주세요.')
    return publicUser(u)
  }

  /* ── 공통 도우미 ── */
  const users = async () => Object.fromEntries((await store.list('users')).map(u => [u.id, u]))
  const nameOf = (map, id) => map[id]?.name || id

  // 프로그램 한 건을 보는 사람에 맞게 다듬습니다. 신청자 명단은 올린 사람과 관리자만 봅니다.
  function shapeProgram(p, apps, me, umap) {
    const mine = apps.find(a => a.uid === me?.id) || null
    const manage = !!me && (p.owner === me.id || isAdmin(me))
    const applicants = manage
      ? apps.map(a => ({ id: a.uid, name: nameOf(umap, a.uid), dept: umap[a.uid]?.dept || '', grade: umap[a.uid]?.grade || '', at: a.at.slice(0, 10), status: a.status }))
      : apps.filter(a => a.status !== '미선정').map(() => ({}))
    return { ...p, ownerName: nameOf(umap, p.owner), applicants, my: mine && { status: mine.status, at: mine.at.slice(0, 10), doneAt: mine.doneAt || '' }, manage }
  }

  async function programsFor(me) {
    const [progs, apps, umap] = await Promise.all([store.list('programs'), store.list('apps'), users()])
    progs.sort((a, b) => (b.created || '').localeCompare(a.created || ''))
    return progs.map(p => shapeProgram(p, apps.filter(a => a.pid === p.id), me, umap))
  }

  async function myRecords(me) {
    const [progs, apps, weights] = await Promise.all([store.list('programs'), store.list('apps'), store.list('weights')])
    const w = Object.fromEntries(weights.map(x => [x.id, x.w]))
    const pmap = Object.fromEntries(progs.map(p => [p.id, p]))
    const rows = apps.filter(a => a.uid === me.id && a.status === '수료' && pmap[a.pid]).map(a => {
      const p = pmap[a.pid]
      return { pid: p.id, title: p.title, type: p.type, dept: p.dept, doneAt: (a.doneAt || a.at).slice(0, 10), weight: w[p.title] ?? 1 }
    })
    rows.sort((a, b) => b.doneAt.localeCompare(a.doneAt))
    return { rows, total: rows.reduce((n, r) => n + r.weight, 0) }
  }

  async function mileage() {
    const [progs, apps, umap, weights, log] = await Promise.all([store.list('programs'), store.list('apps'), users(), store.list('weights'), store.list('weightLog')])
    const pmap = Object.fromEntries(progs.map(p => [p.id, p]))
    const names = [...new Set(progs.map(p => p.title))].sort((a, b) => a.localeCompare(b, 'ko'))
    const w = Object.fromEntries(names.map(n => [n, 1]))
    for (const x of weights) if (x.id in w) w[x.id] = x.w
    const byStudent = {}
    for (const a of apps) {
      if (a.status !== '수료' || !pmap[a.pid]) continue
      const s = byStudent[a.uid] || (byStudent[a.uid] = {})
      const t = pmap[a.pid].title
      s[t] = (s[t] || 0) + 1
    }
    const students = Object.values(umap).filter(u => u.role === 'student').map(u => {
      const counts = byStudent[u.id] || {}
      return { id: u.id, name: u.name, dept: u.dept, grade: u.grade, counts }
    })
    log.sort((a, b) => b.at.localeCompare(a.at))
    return { programs: names, weights: w, students, log: log.slice(0, 200).map(x => ({ ...x, byName: nameOf(umap, x.by) })) }
  }

  /* ── 경로 처리 ── */
  async function handle(method, path, body = {}, me = null) {
    const seg = path.replace(/^\/+|\/+$/g, '').split('/').map(decodeURIComponent)
    const [a, b, c, d] = seg
    const M = method.toUpperCase()

    // 로그인 없이 보는 것
    if (a === 'public' && b === 'news' && M === 'GET') {
      const list = (await store.list('ach')).filter(x => x.status === '승인')
      const umap = await users()
      list.sort((x, y) => (y.date || '').localeCompare(x.date || ''))
      return list.map(x => ({ ...x, author: nameOf(umap, x.owner), cheers: (x.cheers || []).length }))
    }
    if (a === 'public' && b === 'programs' && M === 'GET') return programsFor(null)

    if (!me && a === 'me' && !b && M === 'GET') return null
    if (!me) fail(401, '로그인이 필요합니다.')

    // 내 정보
    if (a === 'me' && !b && M === 'GET') return publicUser(await store.get('users', me.id))
    if (a === 'me' && !b && M === 'PUT') {
      const u = await store.get('users', me.id)
      for (const k of ['phone', 'email']) if (k in body) u[k] = str(body[k], k === 'email' ? 80 : 20)
      if (u.role === 'student' && 'grade' in body) u.grade = str(body.grade, 2)
      await store.put('users', u.id, u)
      return publicUser(u)
    }
    if (a === 'me' && b === 'password' && M === 'PUT') {
      const u = await store.get('users', me.id)
      if (!(await verify(String(body.old || ''), u.pw))) fail(400, '지금 비밀번호가 맞지 않습니다.')
      const pw = String(body.pw || '')
      if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) fail(400, '비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요.')
      u.pw = await hash(pw); u.mustChange = false
      await store.put('users', u.id, u)
      return { ok: true }
    }
    if (a === 'me' && b === 'records' && M === 'GET') return myRecords(me)

    // 개인 저장(국가고시 이어 풀기, 이력서, 할 일 등)
    if (a === 'kv' && M === 'GET' && !b) {
      const rows = await store.list('kv', { prefix: me.id + '|' })
      return Object.fromEntries(rows.map(r => [r.k, r.v]))
    }
    if (a === 'kv' && b && M === 'PUT') {
      const raw = JSON.stringify(body.value ?? null)
      if (raw.length > 3_000_000) fail(413, '저장할 내용이 너무 큽니다.')
      if (body.value === null || body.value === undefined) await store.del('kv', `${me.id}|${b}`)
      else await store.put('kv', `${me.id}|${b}`, { k: b, v: body.value, at: now() })
      return { ok: true }
    }

    // 프로그램
    if (a === 'programs') {
      if (!b && M === 'GET') return programsFor(me)
      if (!b && M === 'POST') {
        need(isStaff(me) || isFaculty(me), '프로그램은 교직원 계정으로 올릴 수 있습니다.')
        const title = str(body.title, 120)
        if (!title) fail(400, '공고 제목을 적어 주세요.')
        const p = {
          id: rid(), owner: me.id, title, type: str(body.type, 20) || '기타', resumeTitle: str(body.resumeTitle, 120),
          dept: str(body.dept, 60), quota: Math.max(0, Number(body.quota) || 0), due: str(body.due, 10), period: str(body.period, 80),
          start: str(body.start, 10), end: str(body.end, 10), cert: str(body.cert, 60), credit: Number(body.credit) || '',
          benefits: Array.isArray(body.benefits) ? body.benefits.map(x => str(x, 20)).slice(0, 10) : [], benefitNote: str(body.benefitNote, 200),
          desc: str(body.desc, 4000), audience: ['student', 'faculty', 'staff', 'all'].includes(body.audience) ? body.audience : 'student',
          open: true, created: now(),
        }
        await store.put('programs', p.id, p)
        return p
      }
      const p = b && await store.get('programs', b)
      if (!p) fail(404, '없는 프로그램입니다.')
      const manage = p.owner === me.id || isAdmin(me)
      if (!c && M === 'PUT') {
        need(manage)
        for (const k of ['title', 'resumeTitle', 'dept', 'due', 'period', 'start', 'end', 'cert', 'benefitNote', 'desc', 'type']) if (k in body) p[k] = str(body[k], k === 'desc' ? 4000 : 200)
        if ('quota' in body) p.quota = Math.max(0, Number(body.quota) || 0)
        if ('open' in body) p.open = !!body.open
        if ('benefits' in body && Array.isArray(body.benefits)) p.benefits = body.benefits.map(x => str(x, 20)).slice(0, 10)
        await store.put('programs', p.id, p)
        return p
      }
      if (!c && M === 'DELETE') {
        need(manage)
        const apps = (await store.list('apps')).filter(x => x.pid === p.id)
        if (apps.some(x => x.status === '수료') && !isAdmin(me)) fail(400, '수료 처리된 학생이 있어 지울 수 없습니다. 모집 마감으로 바꿔 주세요.')
        for (const x of apps) await store.del('apps', x.id)
        await store.del('programs', p.id)
        return { ok: true }
      }
      if (c === 'apply') {
        const key = `${p.id}|${me.id}`
        const cur = await store.get('apps', key)
        if (M === 'POST') {
          if (cur) return cur
          const aud = p.audience || 'student'
          if (aud !== 'all' && aud !== me.role && !isAdmin(me)) fail(403, '신청 대상이 아닙니다.')
          if (!p.open) fail(400, '모집이 마감되었습니다.')
          if (p.due && p.due < kstDate()) fail(400, '신청 기한이 지났습니다.')
          if (p.quota > 0) {
            const n = (await store.list('apps')).filter(x => x.pid === p.id && x.status !== '미선정').length
            if (n >= p.quota) fail(400, '정원이 찼습니다.')
          }
          const app = { id: key, pid: p.id, uid: me.id, status: '신청', at: now() }
          await store.put('apps', key, app)
          return app
        }
        if (M === 'DELETE') {
          if (!cur) return { ok: true }
          if (cur.status !== '신청') fail(400, '선정 이후에는 직접 취소할 수 없습니다. 담당자에게 문의해 주세요.')
          await store.del('apps', key)
          return { ok: true }
        }
      }
      if (c === 'applicants' && d && M === 'PUT') {
        need(manage, '선정과 수료는 프로그램을 올린 담당자와 관리자만 처리할 수 있습니다.')
        const key = `${p.id}|${d}`
        const cur = await store.get('apps', key)
        if (!cur) fail(404, '신청 기록이 없습니다.')
        if (!STATUS.includes(body.status)) fail(400, '알 수 없는 상태입니다.')
        cur.status = body.status
        cur.doneAt = body.status === '수료' ? now() : ''
        cur.by = me.id
        await store.put('apps', key, cur)
        return cur
      }
    }

    // AI 활용 실적(성과 소식) — 관리자 승인 후 공개
    if (a === 'ach') {
      if (!b && M === 'GET') {
        const [list, umap] = await Promise.all([store.list('ach'), users()])
        const shown = list.filter(x => x.status === '승인' || x.owner === me.id || isAdmin(me))
        shown.sort((x, y) => (y.created || '').localeCompare(x.created || ''))
        return shown.map(x => ({ ...x, author: nameOf(umap, x.owner), cheers: (x.cheers || []).length, cheered: (x.cheers || []).includes(me.id), mine: x.owner === me.id }))
      }
      if (!b && M === 'POST') {
        const title = str(body.title, 150)
        if (!title) fail(400, '실적 제목을 적어 주세요.')
        const photo = String(body.photo || '')
        if (photo.length > 1_500_000) fail(413, '사진이 너무 큽니다.')
        const x = {
          id: rid(), owner: me.id, role: me.role === 'admin' ? 'faculty' : me.role, type: str(body.type, 40), title,
          summary: str(body.summary, 120), date: str(body.date, 10), desc: str(body.desc, 12000), photo, caption: str(body.caption, 80),
          email: str(body.email, 80), dept: str(body.dept, 60) || '', cheers: [],
          status: isAdmin(me) ? '승인' : '대기', created: now(),
        }
        await store.put('ach', x.id, x)
        return x
      }
      const x = b && await store.get('ach', b)
      if (!x) fail(404, '없는 글입니다.')
      if (!c && M === 'DELETE') {
        need(x.owner === me.id || isAdmin(me))
        await store.del('ach', x.id)
        return { ok: true }
      }
      if (c === 'decide' && M === 'POST') {
        need(isAdmin(me), '승인은 관리자만 할 수 있습니다.')
        x.status = body.ok ? '승인' : '반려'
        x.decidedBy = me.id; x.decidedAt = now()
        await store.put('ach', x.id, x)
        return x
      }
      if (c === 'cheer' && M === 'POST') {
        if (x.status !== '승인') fail(400, '승인된 글에만 누를 수 있습니다.')
        const set = new Set(x.cheers || [])
        set.has(me.id) ? set.delete(me.id) : set.add(me.id)
        x.cheers = [...set]
        await store.put('ach', x.id, x)
        return { cheers: x.cheers.length, cheered: set.has(me.id) }
      }
    }

    // 교과목방: 교수가 열고, 학생이 코드로 신청, 교수가 승인
    if (a === 'courses') {
      if (!b && M === 'GET') {
        const [list, enr, umap] = await Promise.all([store.list('courses'), store.list('enroll'), users()])
        if (isFaculty(me) && me.role !== 'student') {
          return list.filter(x => x.owner === me.id || isAdmin(me)).map(x => ({
            ...x, students: enr.filter(e => e.cid === x.id).map(e => ({ id: e.uid, name: nameOf(umap, e.uid), dept: umap[e.uid]?.dept || '', grade: umap[e.uid]?.grade || '', status: e.status, at: e.at.slice(0, 10) })),
          }))
        }
        return enr.filter(e => e.uid === me.id).map(e => {
          const x = list.find(y => y.id === e.cid)
          return x && { id: x.id, name: x.name, code: x.code, owner: nameOf(umap, x.owner), status: e.status, bot: e.status === '승인' && x.bot?.published ? x.bot : null }
        }).filter(Boolean)
      }
      if (!b && M === 'POST') {
        need(isFaculty(me), '교과목방은 교수 계정으로 열 수 있습니다.')
        const name = str(body.name, 80)
        if (!name) fail(400, '교과목명을 적어 주세요.')
        const codes = new Set((await store.list('courses')).map(x => x.code))
        let code
        do { code = Math.random().toString(36).slice(2, 8).toUpperCase() } while (codes.has(code))
        const x = { id: rid(), owner: me.id, name, code, bot: { scope: 'materials', hint: 'hint-first', tone: '친절한 존댓말', published: false }, created: now() }
        await store.put('courses', x.id, x)
        return x
      }
      if (b === 'join' && M === 'POST') {
        const code = str(body.code, 10).toUpperCase()
        const x = (await store.list('courses')).find(y => y.code === code)
        if (!x) fail(404, '참여 코드가 맞지 않습니다.')
        const key = `${x.id}|${me.id}`
        if (!(await store.get('enroll', key))) await store.put('enroll', key, { id: key, cid: x.id, uid: me.id, status: '대기', at: now() })
        return { ok: true, name: x.name }
      }
      const x = b && await store.get('courses', b)
      if (!x) fail(404, '없는 교과목방입니다.')
      const own = x.owner === me.id || isAdmin(me)
      if (!c && M === 'PUT') {
        need(own)
        if ('name' in body) x.name = str(body.name, 80)
        if (body.bot && typeof body.bot === 'object') x.bot = { scope: str(body.bot.scope, 20), hint: str(body.bot.hint, 20), tone: str(body.bot.tone, 60), published: !!body.bot.published, materials: str(body.bot.materials, 20000) }
        await store.put('courses', x.id, x)
        return x
      }
      if (!c && M === 'DELETE') {
        need(own)
        for (const e of (await store.list('enroll')).filter(e => e.cid === x.id)) await store.del('enroll', e.id)
        await store.del('courses', x.id)
        return { ok: true }
      }
      if (c === 'enroll' && d && M === 'PUT') {
        need(own)
        const key = `${x.id}|${d}`
        const e = await store.get('enroll', key)
        if (!e) fail(404, '신청 기록이 없습니다.')
        e.status = body.status === '승인' ? '승인' : '거절'
        await store.put('enroll', key, e)
        return e
      }
      if (c === 'enroll' && !d && M === 'DELETE') {
        await store.del('enroll', `${x.id}|${me.id}`)
        return { ok: true }
      }
    }

    // 스터디룸: 직원이 방과 시간대를 열고, 학생이 예약, 직원은 현황 확인
    if (a === 'rooms') {
      if (!b && M === 'GET') {
        const date = str(body.date, 10) || kstDate()
        const [rooms, resv, umap] = await Promise.all([store.list('rooms'), store.list('resv'), users()])
        const day = new Date(date + 'T00:00:00').getDay()
        const staffView = isStaff(me)
        return {
          date,
          rooms: rooms.filter(r => staffView || (r.open && (r.days || []).includes(day))).map(r => ({
            ...r,
            openToday: r.open && (r.days || []).includes(day),
            booked: resv.filter(v => v.rid === r.id && v.date === date).map(v => ({
              slot: v.slot, mine: v.uid === me.id,
              ...(staffView ? { uid: v.uid, name: nameOf(umap, v.uid), dept: umap[v.uid]?.dept || '' } : {}),
            })),
          })),
        }
      }
      if (!b && M === 'POST') {
        need(isStaff(me), '스터디룸은 직원 계정으로 열 수 있습니다.')
        const r = { id: rid(), owner: me.id, name: str(body.name, 40), place: str(body.place, 60), slots: (body.slots || []).map(s => str(s, 5)).filter(Boolean).slice(0, 24), days: (body.days || [1, 2, 3, 4, 5]).map(Number), cap: Number(body.cap) || 0, perDay: Number(body.perDay) || 2, open: true, created: now() }
        if (!r.name || r.slots.length === 0) fail(400, '방 이름과 시간대를 정해 주세요.')
        await store.put('rooms', r.id, r)
        return r
      }
      const r = b && await store.get('rooms', b)
      if (!r) fail(404, '없는 스터디룸입니다.')
      if (!c && M === 'PUT') {
        need(isStaff(me))
        for (const k of ['name', 'place']) if (k in body) r[k] = str(body[k], 60)
        if (Array.isArray(body.slots)) r.slots = body.slots.map(s => str(s, 5)).filter(Boolean)
        if (Array.isArray(body.days)) r.days = body.days.map(Number)
        if ('open' in body) r.open = !!body.open
        if ('perDay' in body) r.perDay = Number(body.perDay) || 2
        await store.put('rooms', r.id, r)
        return r
      }
      if (!c && M === 'DELETE') {
        need(isStaff(me))
        for (const v of (await store.list('resv')).filter(v => v.rid === r.id)) await store.del('resv', v.id)
        await store.del('rooms', r.id)
        return { ok: true }
      }
      if (c === 'reserve') {
        const date = str(body.date, 10), slot = str(body.slot, 5)
        const key = `${r.id}|${date}|${slot}`
        if (M === 'POST') {
          if (!r.open || !r.slots.includes(slot)) fail(400, '예약할 수 없는 시간입니다.')
          if (!(r.days || []).includes(new Date(date + 'T00:00:00').getDay())) fail(400, '이 날은 운영하지 않습니다.')
          if (date < kstDate()) fail(400, '지난 날짜는 예약할 수 없습니다.')
          if (await store.get('resv', key)) fail(409, '이미 예약된 시간입니다.')
          const mine = (await store.list('resv')).filter(v => v.uid === me.id && v.date === date)
          if (mine.length >= (r.perDay || 2)) fail(400, `하루 ${r.perDay || 2}시간까지 예약할 수 있습니다.`)
          const v = { id: key, rid: r.id, date, slot, uid: me.id, at: now() }
          await store.put('resv', key, v)
          return v
        }
        if (M === 'DELETE') {
          const v = await store.get('resv', key)
          if (!v) return { ok: true }
          need(v.uid === me.id || isStaff(me))
          await store.del('resv', key)
          return { ok: true }
        }
      }
    }

    // 학과 CBT 문항: 올린 학과의 학생에게만 보입니다
    if (a === 'cbt') {
      if (b === 'items' && !c && M === 'GET') {
        const list = await store.list('cbtItems')
        return list.filter(x => isAdmin(me) || x.dept === me.dept).map(x => ({ ...x, mine: x.owner === me.id }))
      }
      if (b === 'items' && !c && M === 'POST') {
        need(isFaculty(me), '문항은 교수 계정으로 올릴 수 있습니다.')
        const items = Array.isArray(body.items) ? body.items.slice(0, 2000) : []
        if (items.length === 0) fail(400, '올릴 문항이 없습니다.')
        const x = { id: rid(), owner: me.id, dept: str(body.dept, 40) || me.dept, title: str(body.title, 80) || '학과 문항', job: str(body.job, 40), items, created: now() }
        await store.put('cbtItems', x.id, x)
        return { id: x.id, count: items.length }
      }
      if (b === 'items' && c && M === 'DELETE') {
        const x = await store.get('cbtItems', c)
        if (!x) return { ok: true }
        need(x.owner === me.id || isAdmin(me))
        await store.del('cbtItems', c)
        return { ok: true }
      }
    }

    // 마일리지: 교수·직원은 모두 조회, 교수는 가중치 조정(변경 기록 남김)
    if (a === 'mileage') {
      if (!b && M === 'GET') { need(isFaculty(me) || isStaff(me), '교직원만 볼 수 있습니다.'); return mileage() }
      if (b === 'weights' && c && M === 'PUT') {
        need(isFaculty(me), '가중치는 교수 계정으로 조정할 수 있습니다.')
        const w = Number(body.w)
        if (!Number.isFinite(w) || w < 0 || w > 10) fail(400, '가중치는 0~10 사이여야 합니다.')
        const old = (await store.get('weights', c))?.w ?? 1
        if (old === w) return { ok: true }
        await store.put('weights', c, { id: c, w, by: me.id, at: now() })
        await store.put('weightLog', rid(), { name: c, old, new: w, by: me.id, at: now() })
        return { ok: true }
      }
    }

    // 관리자
    if (a === 'admin') {
      need(isAdmin(me), '관리자만 쓸 수 있습니다.')
      if (b === 'roster' && M === 'GET') {
        const list = await store.list('roster')
        const umap = await users()
        return list.map(r => ({ ...r, joined: !!umap[r.id] }))
      }
      if (b === 'roster' && M === 'POST') {
        const rows = Array.isArray(body.rows) ? body.rows : []
        let added = 0, skipped = 0
        if (body.replace) for (const r of await store.list('roster')) await store.del('roster', r.id)
        for (const r of rows) {
          const id = str(r.id, 20), role = { 학생: 'student', 교수: 'faculty', 직원: 'staff' }[str(r.role)] || str(r.role)
          if (!/^[0-9A-Za-z]{3,20}$/.test(id) || !['student', 'faculty', 'staff'].includes(role)) { skipped++; continue }
          await store.put('roster', id, { id, name: str(r.name, 30), role, dept: str(r.dept, 40) })
          added++
        }
        return { added, skipped }
      }
      if (b === 'roster' && c && M === 'DELETE') { await store.del('roster', c); return { ok: true } }
      if (b === 'users' && !c && M === 'GET') return (await store.list('users')).map(publicUser)
      const u = c && await store.get('users', c)
      if (b === 'users' && u && !d && M === 'PUT') {
        if ('disabled' in body) u.disabled = !!body.disabled
        if (body.role && ['student', 'faculty', 'staff', 'admin'].includes(body.role)) u.role = body.role
        if ('dept' in body) u.dept = str(body.dept, 40)
        await store.put('users', u.id, u)
        return publicUser(u)
      }
      if (b === 'users' && u && d === 'reset' && M === 'POST') {
        const temp = 'ghu' + Math.floor(10000000 + Math.random() * 89999999)
        u.pw = await hash(temp); u.mustChange = true
        await store.put('users', u.id, u)
        return { temp }
      }
      if (b === 'stats' && M === 'GET') {
        const [us, progs, apps, ach] = await Promise.all([store.list('users'), store.list('programs'), store.list('apps'), store.list('ach')])
        const byRole = r => us.filter(u => u.role === r).length
        return { users: us.length, student: byRole('student'), faculty: byRole('faculty'), staff: byRole('staff'), programs: progs.length, completed: apps.filter(x => x.status === '수료').length, pending: ach.filter(x => x.status === '대기').length }
      }
    }

    fail(404, '없는 경로입니다.')
  }

  return { signup, login, handle, isAdmin }
}
