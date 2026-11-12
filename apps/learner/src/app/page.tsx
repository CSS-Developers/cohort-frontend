import { ArrowUpRight, Button, Card } from "../../../../packages/ui/src/components";
import LeadershipCards from "../components/LeadershipCards";
import GlassScreens from "../components/GlassScreens";
import StudentAtDeskIllustration from "../components/StudentAtDeskIllustration";

export default function LearnerHomePage() {
  return (
    <main>
      <nav className="site-nav shell" aria-label="Main navigation">
        <a className="wordmark" href="/" aria-label="Cohort Learn home">
          <span className="wordmark-mark">C</span>
          <span>Cohort<span className="wordmark-accent">.</span></span>
        </a>
        <div className="nav-links">
          <a href="#paths">Learning paths</a>
          <a href="#method">How it works</a>
          <a href="#community">Community</a>
        </div>
        <div className="nav-actions">
          <a className="nav-login" href="/login">Log in</a>
          <Button href="/signup">Start learning <ArrowUpRight /></Button>
        </div>
      </nav>

      <section className="hero shell">
        <div className="hero-copy reveal">
          <h1>Build skills.<br />Change your<br /><em>story.</em></h1>
          <p className="hero-intro">
            Cohort Learn is a platform to get KNUST accredited courses with
            certifications and other accolades. Kickstart your tech journey
            with us.
          </p>
          <div className="hero-proof">
            <div className="avatar-stack" aria-hidden="true">
              <span className="avatar avatar-one" />
              <span className="avatar avatar-two" />
              <span className="avatar avatar-four" />
            </div>
            <span>Join 1, 000+ Other Students.</span>
          </div>
        </div>
        <div className="hero-visual reveal reveal-delay">
          <img className="hero-cross" src="/abstract-cross-shape.png" alt="" />
          <div className="hero-student-illustration" aria-label="Student working at a multi-screen workstation">
            <StudentAtDeskIllustration />
          </div>
          <GlassScreens />
        </div>
      </section>

      <section className="trust-strip">
        <div className="shell trust-content">
          <span className="eyebrow">Made for the next version of you</span>
          <div className="trust-points"><span>✦ Learn by doing</span><span>✦ Go at your pace</span><span>✦ Never learn alone</span></div>
        </div>
      </section>

      <section className="section shell" id="paths">
        <div className="section-heading">
          <div><span className="eyebrow">Choose your direction</span><h2>There is more than<br /><em>one way</em> to grow.</h2></div>
          <p>Start where you are. We’ll help you turn curiosity into a practical path forward—with lessons that feel relevant from day one.</p>
        </div>
        <LeadershipCards />
      </section>

      <section className="method-section" id="method">
        <div className="shell method-layout">
          <div className="method-art">
            <div className="method-circle"><span>01</span><span>02</span><span>03</span></div>
            <div className="method-note note-one">Learn with intention.</div>
            <div className="method-note note-two">Make it yours.</div>
            <div className="method-note note-three">Share the win.</div>
          </div>
          <div className="method-copy"><span className="eyebrow">A better way to learn</span><h2>Small steps.<br /><em>Real progress.</em></h2><p>Big goals become possible when learning fits into your real life. Cohort gives you the structure to start, the practice to improve, and a community to keep you going.</p><div className="method-list"><div><strong>01</strong><span><b>Find your focus</b><small>A clear path, made for your goals.</small></span></div><div><strong>02</strong><span><b>Practise in context</b><small>Projects that turn knowledge into ability.</small></span></div><div><strong>03</strong><span><b>See how far you’ve come</b><small>Progress you can feel and show.</small></span></div></div></div>
        </div>
      </section>

      <section className="experience-section shell">
        <div className="section-heading centered"><span className="eyebrow">More than a course</span><h2>Learning should feel like<br /><em>an experience.</em></h2><p>Everything you need to keep moving, all in one place.</p></div>
        <div className="experience-grid">
          <Card className="experience-card experience-main"><div className="experience-screen"><div className="screen-nav"><span /> <span /> <span /></div><div className="screen-content"><small>MONDAY, 12 AUGUST</small><h3>Good morning, Ama.</h3><p>Ready to make progress?</p><div className="screen-progress"><span>Continue your path</span><b>74%</b><i /></div></div></div><h3>Know what to do next</h3><p>Your home for focused learning, meaningful practice, and a little encouragement.</p></Card>
          <Card className="experience-card"><div className="experience-symbol symbol-orange">✦</div><h3>Practice that sticks</h3><p>Try, make mistakes, and build real confidence through hands-on challenges.</p><a href="#paths">Explore practice <ArrowUpRight /></a></Card>
          <Card className="experience-card"><div className="experience-symbol symbol-blue">↗</div><h3>People in your corner</h3><p>Learn alongside a community that celebrates your small wins.</p><a href="#community">Meet the community <ArrowUpRight /></a></Card>
        </div>
      </section>

      <section className="community-section" id="community">
        <div className="shell community-layout"><div><span className="eyebrow">Progress is better together</span><h2>Your people are<br /><em>already here.</em></h2><p>Ask a question. Share a win. Find the reminder you need on the days learning feels hard.</p><Button href="/signup">Join the community <ArrowUpRight /></Button></div><div className="community-wall"><div className="wall-card wall-card-one"><span className="wall-avatar">S</span><p>Finished my first project today! Tiny step, big feeling ✨</p><small>Samira · 2 min ago</small></div><div className="wall-card wall-card-two"><span className="wall-avatar">J</span><p>Keep going, you’re closer than you think.</p><small>Jordan · 8 min ago</small></div><div className="wall-card wall-card-three"><span className="wall-avatar">✦</span><p>1 week streak</p><strong>7</strong></div></div></div>
      </section>

      <section className="faq-section shell" id="faq">
        <div className="section-heading"><div><span className="eyebrow">A few good questions</span><h2>Start with<br /><em>what matters.</em></h2></div><p>Not sure where to begin? That’s exactly what the first step is for.</p></div>
        <div className="faq-list">
          <details open><summary>Is Cohort right for beginners? <span>+</span></summary><p>Yes. Every path starts with the foundations and gives you a clear next step, whether you are completely new or brushing up an existing skill.</p></details>
          <details><summary>How much time do I need to commit? <span>+</span></summary><p>Cohort is designed around real life. Start with a focused session, return when you can, and keep your progress moving at a pace that works for you.</p></details>
          <details><summary>Can I try it before paying? <span>+</span></summary><p>Yes. You can start learning for free and explore the experience before deciding whether a paid plan is right for you.</p></details>
        </div>
        <p className="pricing-note">Simple access, when you’re ready <a href="/pricing">See plans <ArrowUpRight /></a></p>
      </section>

      <section className="quiet-section shell">
        <span className="eyebrow">Ready when you are</span><h2>Your next chapter<br />starts with <em>one step.</em></h2><Button href="/signup">Start learning for free <ArrowUpRight /></Button><p className="quiet-note">No pressure. No complicated plans. Just a place to begin.</p>
      </section>

      <footer className="site-footer shell"><a className="wordmark" href="/"><span className="wordmark-mark">C</span><span>Cohort<span className="wordmark-accent">.</span></span></a><span>Learn something that changes everything.</span><div><a href="/privacy">Privacy</a><a href="/contact">Contact</a><a href="/login">Log in</a></div></footer>
    </main>
  );
}
