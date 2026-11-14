import PublicShell from "../../components/PublicShell";
import { PasswordResetFlow } from "../../components/AuthFlows";
export default function ResetPassword(){return <PublicShell><main className="simple-page shell auth-narrow"><span className="mono-label">ACCOUNT SECURITY // RESET</span><h1>Reset your<br/><span>password.</span></h1><p>Enter your email or phone number and we’ll send a secure verification code.</p><PasswordResetFlow/><p>Remembered it? <a href="/login">Return to login</a></p></main></PublicShell>}
