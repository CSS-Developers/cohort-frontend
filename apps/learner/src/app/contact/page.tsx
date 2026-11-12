import { PublicShell, PublicPage } from "../../components/PublicShell";

export default function ContactPage() {
  return <PublicShell><PublicPage eyebrow="We are here to help" title={<>Have a question?<br /><em>Let’s talk.</em></>} intro="Tell us what you need and the Cohort team will get back to you."><section className="contact-layout shell"><div><h2>Start a conversation.</h2><p>Questions about a learning path, partnerships, or access? Send us a note and we will point you in the right direction.</p><a className="contact-email" href="mailto:hello@cohortlearn.com">hello@cohortlearn.com</a></div><form className="contact-form"><label>Name<input type="text" required /></label><label>Email<input type="email" required /></label><label>Message<textarea rows={5} required /></label><button className="ui-button ui-button--primary" type="submit">Send message</button></form></section></PublicPage></PublicShell>;
}
