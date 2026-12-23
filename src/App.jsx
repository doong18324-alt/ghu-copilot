import { lazy, Suspense } from 'react'
const VitalOnCare = lazy(() => import('./webapps/vital-oncare.jsx'))
const CbtItems = lazy(() => import('./pages/cbt-items.jsx'))
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { FilesPage, Login, TaskPage } from './pages/common.jsx'
import { JihuPage } from './pages/jihu.jsx'
import { StaffHome, Projects, Todo, OfficialDocs, Meeting, Evaluation } from './pages/staff.jsx'
import { FacultyHome, Courses, BotBuilder, ItemGen, Training } from './pages/faculty.jsx'
import { StudentHome, MyCourses, Exam, Clinical, StudyRoom, Notes, Records } from './pages/student.jsx'
import { ProgramAdmin, Programs, Achievements } from './pages/shared.jsx'
import { AdminHome, Approvals, Roster, Users, Mileage, RoomAdmin, Account } from './pages/ops.jsx'
import { PublicLayout, Root, Home, About, Showcase, Article, Recruit } from './pages/public.jsx'
import { Resume } from './pages/resume.jsx'
import { AppMarket, AppDetail, RoleApps } from './pages/market.jsx'
import { RunApp } from './pages/run.jsx'
import { GuidePublic, FaqPage, PromptLibrary, ManualLibrary } from './pages/library.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/start" element={<Login />} />

      <Route element={<PublicLayout />}>
        <Route path="/" element={<Root />} />
        <Route path="/home" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/about/:page" element={<About />} />
        <Route path="/news" element={<Showcase />} />
        <Route path="/news/:id" element={<Article />} />
        <Route path="/recruit" element={<Recruit />} />
        <Route path="/market" element={<AppMarket />} />
        <Route path="/market/:id" element={<AppDetail />} />
        <Route path="/guide" element={<GuidePublic />} />
        <Route path="/guide/:tab" element={<GuidePublic />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/run/:id" element={<RunApp />} />
      </Route>

      <Route path="/staff" element={<Layout />}>
        <Route index element={<StaffHome />} />
        <Route path="chat" element={<JihuPage />} />
        <Route path="todo" element={<Todo />} />
        <Route path="projects" element={<Projects />} />
        <Route path="docs" element={<OfficialDocs />} />
        <Route path="meeting" element={<Meeting />} />
        <Route path="evaluation" element={<Evaluation />} />
        <Route path="program-admin" element={<ProgramAdmin />} />
        <Route path="rooms" element={<RoomAdmin />} />
        <Route path="mileage" element={<Mileage />} />
        <Route path="account" element={<Account />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="analysis" element={<TaskPage task="analysis" title="문서·데이터 분석" desc="보고서 요약이나 엑셀 자료 집계를 부탁하는 프롬프트를 만듭니다. 분석할 파일은 AI에 함께 첨부하세요." placeholder="예: 첨부한 만족도 조사 결과를 학과별로 요약해 줘" />} />
        <Route path="research" element={<TaskPage task="research" title="심층 리서치" desc="정책, 타 대학 사례, 통계를 조사하고 출처와 함께 정리합니다." placeholder="예: 전문대학 생성형 AI 도입 사례를 조사해 줘" />} />
        <Route path="webapps" element={<RoleApps role="staff" />} />
        <Route path="prompts" element={<PromptLibrary role="staff" />} />
        <Route path="manuals" element={<ManualLibrary role="staff" />} />
        <Route path="files" element={<FilesPage />} />
      </Route>

      <Route path="/faculty" element={<Layout />}>
        <Route index element={<FacultyHome />} />
        <Route path="chat" element={<JihuPage />} />
        <Route path="courses" element={<Courses />} />
        <Route path="bot" element={<BotBuilder />} />
        <Route path="design" element={<TaskPage task="design" title="수업 설계 조교" desc="학습목표, 차시 구성, 활동, 평가 루브릭을 함께 설계합니다." placeholder="예: 보행분석 3주차 90분 수업을 설계해 줘" />} />
        <Route path="items" element={<ItemGen />} />
        <Route path="research" element={<TaskPage task="research" title="연구에 AI 쓰기" desc="문헌 검토 계획, 통계 분석 코드, IRB 서식 초안, 영문 교정을 돕습니다. 결과는 반드시 원문과 대조해 확인하세요." placeholder="예: 노인 낙상 예방 운동 RCT 문헌 검색식을 만들어 줘" />} />
        <Route path="apps" element={<TaskPage task="apps" title="전공 앱 만들기" desc="만들고 싶은 실습용 앱을 말로 설명하면 화면 구성과 코드 초안을 만듭니다." placeholder="예: 학생이 관절가동범위를 입력하면 정상 범위와 비교해 주는 앱" />} />
        <Route path="training" element={<Training />} />
        <Route path="mileage" element={<Mileage />} />
        <Route path="cbt-items" element={<Suspense fallback={null}><CbtItems /></Suspense>} />
        <Route path="account" element={<Account />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="webapps" element={<RoleApps role="faculty" />} />
        <Route path="oncare" element={<Suspense fallback={null}><VitalOnCare /></Suspense>} />
        <Route path="prompts" element={<PromptLibrary role="faculty" />} />
        <Route path="manuals" element={<ManualLibrary role="faculty" />} />
        <Route path="files" element={<FilesPage />} />
      </Route>

      <Route path="/student" element={<Layout />}>
        <Route index element={<StudentHome />} />
        <Route path="chat" element={<JihuPage />} />
        <Route path="courses" element={<MyCourses />} />
        <Route path="notes" element={<Notes />} />
        <Route path="exam" element={<Exam />} />
        <Route path="clinical" element={<Clinical />} />
        <Route path="room" element={<StudyRoom />} />
        <Route path="programs" element={<Programs />} />
        <Route path="resume" element={<Resume />} />
        <Route path="records" element={<Records />} />
        <Route path="account" element={<Account />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="webapps" element={<RoleApps role="student" />} />
        <Route path="oncare" element={<Suspense fallback={null}><VitalOnCare /></Suspense>} />
        <Route path="prompts" element={<PromptLibrary role="student" />} />
        <Route path="manuals" element={<ManualLibrary role="student" />} />
        <Route path="files" element={<FilesPage />} />
      </Route>

      <Route path="/admin" element={<Layout />}>
        <Route index element={<AdminHome />} />
        <Route path="approvals" element={<Approvals />} />
        <Route path="roster" element={<Roster />} />
        <Route path="users" element={<Users />} />
        <Route path="account" element={<Account />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
