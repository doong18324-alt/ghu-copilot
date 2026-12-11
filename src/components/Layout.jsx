import { NavLink, Link, Outlet, useLocation, Navigate, useNavigate } from 'react-router-dom'
import { ROLES, SITE } from '../config.js'
import { roleFromPath } from '../lib/store.js'
import { useSession, allowedApps, homeOf } from '../lib/session.jsx'
import { ROLE_NAMES } from '../core/core.js'

export default function Layout() {
  const { user, logout } = useSession()
  const loc = useLocation()
  const nav = useNavigate()
  const role = roleFromPath(loc.pathname)
  const conf = ROLES[role]
  if (!user) return <Navigate to="/start" replace state={{ from: loc.pathname }} />
  const apps = allowedApps(user)
  if (!conf || !apps.includes(role)) return <Navigate to={homeOf(user)} replace />

  return (
    <div className="app">
      <nav className="sidebar" aria-label={`${conf.label} 메뉴`}>
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span><span className="brand-name">{SITE.name}</span><span className="brand-sub">{SITE.sub}</span></span>
        </Link>

        {apps.length > 1 && (
          <div className="role-switch" aria-label="앱 전환">
            {apps.map(key => (
              <NavLink key={key} to={`/${key}`} end={false} className={() => (key === role ? 'active' : '')}>{ROLES[key].label}</NavLink>
            ))}
          </div>
        )}

        {conf.groups.map(g => (
          <div className="nav-group" key={g.label}>
            <span className="nav-label">{g.label}</span>
            {g.items.map(([path, label]) => (
              <NavLink key={path} to={`/${role}${path ? '/' + path : ''}`} end>{label}</NavLink>
            ))}
          </div>
        ))}

        <div className="side-links">
          <Link to="/about">본부 소개</Link>
          <Link to="/news">성과 소식</Link>
          <Link to="/recruit">프로그램 모집</Link>
          <Link to="/market">앱마켓</Link>
          <Link to="/faq">자주 묻는 질문</Link>
        </div>

        <div className="side-user">
          <span><b>{user.name}</b><span className="muted">{[ROLE_NAMES[user.role], user.dept].filter(Boolean).join(' · ')}</span></span>
          <button type="button" className="btn" style={{ minHeight: 34, padding: '0 12px' }} onClick={async () => { await logout(); nav('/start', { replace: true }) }}>로그아웃</button>
        </div>
      </nav>

      <main className="main">
        <div className="container">
          <div className="topbar">
            <div>
              <div className="eyebrow">{conf.label} 앱</div>
              <div className="title">{user.name} {conf.greeting}</div>
            </div>
          </div>
          {user.mustChange && <div className="check warn" role="alert">관리자가 비밀번호를 초기화했습니다. <Link to={`/${role}/account`}>내 계정</Link>에서 새 비밀번호로 바꿔 주세요.</div>}
          <Outlet />
        </div>
      </main>
    </div>
  )
}
