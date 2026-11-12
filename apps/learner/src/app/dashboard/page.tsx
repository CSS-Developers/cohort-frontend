const courses = [
  { title: "Frontend foundations", meta: "12 lessons · 68% complete", progress: 68, color: "coral", icon: "◈" },
  { title: "Build with JavaScript", meta: "8 lessons · 32% complete", progress: 32, color: "orange", icon: "</>" },
  { title: "Design for the web", meta: "10 lessons · Not started", progress: 0, color: "violet", icon: "✦" },
];

const friends = ["Ama Mensah", "Kojo Owusu", "Zainab Bello", "M. Rafik Atmaka", "Sarah K.", "Daniel Osei"];

export default function DashboardPage() {
  return (
    <main className="dashboard-app">
      <aside className="dashboard-sidebar">
        <a className="dashboard-brand" href="/">Cohort<span>.</span></a>
        <span className="dashboard-section-label">My desk</span>
        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          <a className="dashboard-nav-active" href="/dashboard"><b>⌂</b> Dashboard</a>
          <a href="/courses"><b>▣</b> Learning paths</a>
          <a href="/workspace"><b>⌘</b> Workspace</a>
          <a href="/projects"><b>◇</b> Projects</a>
          <span className="dashboard-section-label">Community</span>
          <a href="/community"><b>◌</b> Community <i>4</i></a>
          <a href="/mentor/dashboard"><b>◎</b> Mentor space</a>
          <a href="/achievements"><b>✧</b> Achievements</a>
        </nav>
        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-upgrade-art">✦</div>
          <strong>Keep your momentum.</strong>
          <p>Small steps add up. Come back tomorrow and keep learning.</p>
          <a href="/paths">Explore paths <span>↗</span></a>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="dashboard-mobile-brand">Cohort<span>.</span></div>
          <div className="dashboard-search"><span>⌕</span><input aria-label="Search" placeholder="Search lessons, paths, projects..." /></div>
          <div className="dashboard-user-actions"><button aria-label="Notifications">♢</button><button className="dashboard-avatar" aria-label="Open profile">A</button></div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome">
            <div><span className="eyebrow">Wednesday, 12 November</span><h1>Good morning, Ama<span>.</span></h1><p>Ready to make a little progress today?</p></div>
            <div className="dashboard-welcome-shape" aria-hidden="true"><span>✦</span><i>+</i><b>02</b></div>
          </section>

          <section className="dashboard-section">
            <div className="dashboard-heading"><div><span className="eyebrow">Your learning</span><h2>Pick up where you left off</h2></div><a href="/courses">View all <span>↗</span></a></div>
            <div className="dashboard-course-grid">{courses.map((course) => <a className={`dashboard-course dashboard-course-${course.color}`} href="/learn/frontend-foundations/lesson-1" key={course.title}><div className="dashboard-course-icon">{course.icon}</div><span className="dashboard-course-tag">{course.progress ? "IN PROGRESS" : "READY WHEN YOU ARE"}</span><h3>{course.title}</h3><p>{course.meta}</p><div className="dashboard-progress"><span style={{ width: `${course.progress}%` }} /></div><strong>{course.progress ? "Continue learning" : "Start path"} <span>↗</span></strong></a>)}</div>
          </section>

          <section className="dashboard-lower-grid">
            <div className="dashboard-panel dashboard-activity-panel"><div className="dashboard-heading"><div><span className="eyebrow">This week</span><h2>Your activity</h2></div><span className="dashboard-streak">✦ 4 day streak</span></div><div className="dashboard-chart"><div className="dashboard-chart-y"><span>4h</span><span>3h</span><span>2h</span><span>1h</span><span>0</span></div><div className="dashboard-bars">{[38, 58, 25, 72, 48, 86, 20].map((height, index) => <div key={index}><i style={{ height: `${height}%` }} /><span>{["M", "T", "W", "T", "F", "S", "S"][index]}</span></div>)}</div></div></div>
            <div className="dashboard-panel dashboard-quest-panel"><div className="dashboard-heading"><div><span className="eyebrow">A small win today</span><h2>Daily focus</h2></div><span className="dashboard-check">✓</span></div><p>Complete one lesson and keep your learning habit alive.</p><div className="dashboard-quest-progress"><span style={{ width: "62%" }} /></div><div className="dashboard-quest-meta"><span>1 of 2 completed</span><strong>+140 XP</strong></div><a href="/learn/frontend-foundations/lesson-1">Continue lesson <span>↗</span></a></div>
          </section>

          <section className="dashboard-section dashboard-community-section"><div className="dashboard-heading"><div><span className="eyebrow">Progress is better together</span><h2>Your people are learning too</h2></div><a href="/community">Open community <span>↗</span></a></div><div className="dashboard-community-cards"><article><div className="dashboard-mini-avatar">S</div><p>Finished my first project today! Tiny step, big feeling.</p><small>Samira · 2 min ago</small></article><article><div className="dashboard-mini-avatar blue">K</div><p>Who is working through the JavaScript path this week?</p><small>Kojo · 8 min ago</small></article><article className="dashboard-friends"><strong>People in your corner</strong>{friends.slice(0, 4).map((friend, index) => <span key={friend}><i className={`dashboard-friend-avatar friend-${index}`}>{friend[0]}</i>{friend}</span>)}<a href="/community">See everyone ↗</a></article></div></section>
        </div>
      </section>
    </main>
  );
}
