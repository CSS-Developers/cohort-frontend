import PublicShell from "../../components/PublicShell";
import { LoginFlow } from "../../components/AuthFlows";
export default function Login(){return <PublicShell><main className="auth-layout shell"><section><span className="mono-label">WELCOME BACK // AUTH</span><h1>Keep building<br/><span>what’s next.</span></h1><p>Sign in to pick up your modules, labs, reviews, and certification readiness plan.</p></section><section><div className="auth-card"><LoginFlow/></div><p className="auth-switch">New to Cohort? <a href="/signup">Create an account</a></p></section></main></PublicShell>}
