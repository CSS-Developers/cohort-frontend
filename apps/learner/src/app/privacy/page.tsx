import { PublicShell, PublicPage } from "../../components/PublicShell";

export default function PrivacyPage() {
  return <PublicShell><PublicPage eyebrow="Your trust matters" title={<>A clear approach<br /><em>to privacy.</em></>} intro="This page explains the information Cohort collects and how we use it."><article className="legal-copy shell"><h2>What we collect</h2><p>We collect the information you provide when you create an account, enrol in a path, contact us, or participate in the Cohort community.</p><h2>How we use it</h2><p>We use your information to provide learning experiences, track progress, improve the platform, and communicate important account updates. We do not sell your personal information.</p><h2>Your choices</h2><p>You can ask to access, update, or remove your account information at any time by contacting us at hello@cohortlearn.com.</p><p className="legal-updated">Last updated: November 2026</p></article></PublicPage></PublicShell>;
}
