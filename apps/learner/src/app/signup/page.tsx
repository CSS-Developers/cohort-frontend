import PublicShell from "../../components/PublicShell";
import { SignupFlow } from "../../components/AuthFlows";
export default function Signup(){return <PublicShell><main className="auth-layout shell"><section><span className="mono-label">JOIN COHORT // 01</span><h1>Start with a<br/><span>clear direction.</span></h1><p>Verify your contact, answer three placement questions, and get a recommended technical track.</p></section><section><SignupFlow/><p className="auth-switch">Already learning? <a href="/login">Log in</a></p></section></main></PublicShell>}
