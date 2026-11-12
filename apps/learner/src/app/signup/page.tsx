import { PublicShell } from "../../components/PublicShell";

export default function SignupPage() {
  return <PublicShell><main className="auth-page shell"><div className="auth-card"><span className="eyebrow">Start here</span><h1>Build your<br /><em>next chapter.</em></h1><p>Create your free account and find a path that fits your goals.</p><form><label>Full name<input type="text" placeholder="Your name" required /></label><label>Email address<input type="email" placeholder="you@example.com" required /></label><label>Password<input type="password" placeholder="At least 8 characters" minLength={8} required /></label><button className="ui-button ui-button--primary" type="submit">Create account</button></form><p className="auth-switch">Already learning with us? <a href="/login">Log in</a></p></div></main></PublicShell>;
}
