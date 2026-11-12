import { PublicShell } from "../../components/PublicShell";

export default function LoginPage() {
  return <PublicShell><main className="auth-page shell"><div className="auth-card"><span className="eyebrow">Welcome back</span><h1>Keep your<br /><em>momentum.</em></h1><p>Log in to continue your learning journey.</p><form><label>Email address<input type="email" placeholder="you@example.com" required /></label><label>Password<input type="password" placeholder="Enter your password" required /></label><a className="form-link" href="/signup">Forgot your password?</a><button className="ui-button ui-button--primary" type="submit">Log in</button></form><p className="auth-switch">New to Cohort? <a href="/signup">Create an account</a></p></div></main></PublicShell>;
}
