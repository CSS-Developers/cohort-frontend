import PublicShell from "./PublicShell";

export default function LearnerShell({ children, rail }: { children: React.ReactNode; rail: React.ReactNode }) {
  return <PublicShell><div className="learner-layout shell"><aside className="learner-sidebar"><span className="mono-label">MY DESK</span><nav><a className="is-active" href="/dashboard">▦ <span>Dashboard</span></a><a href="/learn/software-engineering">◫ <span>Learning path</span></a><a href="/access">◷ <span>Access & billing</span></a></nav><span className="mono-label">ACCOUNT</span><nav><a href="/login">⇥ <span>Sign out</span></a></nav></aside><main className="learner-main">{children}</main><aside className="learner-rail">{rail}</aside></div></PublicShell>;
}
