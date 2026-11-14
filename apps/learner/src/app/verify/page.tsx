import PublicShell from "../../components/PublicShell";
import { VerifyContactFlow } from "../../components/AuthFlows";
export default function Verify(){return <PublicShell><main className="simple-page shell auth-narrow"><span className="mono-label">ACCOUNT SECURITY // VERIFY</span><h1>Confirm your<br/><span>contact.</span></h1><p>Enter the code we sent to verify your email or phone number before continuing.</p><VerifyContactFlow/><p>Already verified? <a href="/login">Return to login</a></p></main></PublicShell>}
