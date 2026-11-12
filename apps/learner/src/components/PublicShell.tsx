import { ArrowUpRight, Button } from "../../../../packages/ui/src/components";

export function PublicShell({
  children,
  active,
}: {
  children: React.ReactNode;
  active?: string;
}) {
  return (
    <>
      <header className="public-header shell">
        <a className="public-wordmark" href="/" aria-label="Cohort Learn home">Cohort.</a>
        <nav className="public-nav" aria-label="Public navigation">
          <a className={active === "paths" ? "is-active" : ""} href="/paths">Learning paths</a>
          <a href="/#method">How it works</a>
          <a href="/#community">Community</a>
        </nav>
        <div className="public-actions">
          <a href="/login">Log in</a>
          <Button href="/signup">Start learning <ArrowUpRight /></Button>
        </div>
      </header>
      {children}
      <footer className="public-footer shell">
        <a className="public-wordmark" href="/">Cohort.</a>
        <span>Learn something that changes everything.</span>
        <div><a href="/privacy">Privacy</a><a href="/contact">Contact</a><a href="/login">Log in</a></div>
      </footer>
    </>
  );
}

export function PublicPage({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="public-page">
      <section className="public-hero shell">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </section>
      {children}
    </main>
  );
}
