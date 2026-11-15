import ProfileMenu from "./ProfileMenu";
import { ArrowRight } from "./Icons";

export default function PublicShell({ children, authenticated = false }: { children: React.ReactNode; authenticated?: boolean }) {
  return <><header className={`site-nav shell ${authenticated ? "site-nav--authenticated" : ""}`}><a className="technical-wordmark" href="/">COHORT<span>//</span></a>{authenticated ? <ProfileMenu /> : <><nav className="nav-links"><a href="/paths">Tracks</a><a href="/#method">How it works</a><a href="/#faq">FAQ</a></nav><div className="nav-actions"><a className="nav-login" href="/login">Log in</a><a className="ui-button ui-button--primary" href="/signup">Start assessment <ArrowRight /></a></div></>}</header>{children}<footer className="site-footer shell"><a className="technical-wordmark" href="/">COHORT<span>//</span></a><span>Technical skills for real opportunities.</span><div><a href="/privacy">Privacy</a><a href="/contact">Contact</a><a href="/login">Log in</a></div></footer></>;
}
