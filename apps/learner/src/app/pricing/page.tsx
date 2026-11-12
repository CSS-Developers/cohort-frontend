import { ArrowUpRight, Button } from "../../../../../packages/ui/src/components";
import { PublicPage, PublicShell } from "../../components/PublicShell";

const plans = [{ name: "Starter", price: "Free", text: "Explore the platform and start building a learning habit.", items: ["Introductory lessons", "Community access", "Progress tracking"] }, { name: "Focused", price: "₵120", text: "Everything you need to move through a complete learning path.", items: ["Full path access", "Projects and labs", "Certificates", "Mentor guidance"] }, { name: "Team", price: "Let’s talk", text: "A practical learning experience for teams and organisations.", items: ["Custom learning paths", "Team progress", "Dedicated support"] }];

export default function PricingPage() {
  return <PublicShell><PublicPage eyebrow="Simple access" title={<>Choose the pace<br /><em>that fits you.</em></>} intro="Start free, build confidence, and unlock deeper practice when you are ready."><section className="pricing-grid shell">{plans.map((plan) => <article className="pricing-card" key={plan.name}><span className="eyebrow">{plan.name}</span><strong>{plan.price}</strong><p>{plan.text}</p><ul>{plan.items.map((item) => <li key={item}>✦ {item}</li>)}</ul><Button href="/signup">{plan.name === "Team" ? "Talk to us" : "Get started"} <ArrowUpRight /></Button></article>)}</section></PublicPage></PublicShell>;
}
