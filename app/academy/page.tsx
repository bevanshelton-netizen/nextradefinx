import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NexLearn Academy",
  description: "Structured financial-market education covering market foundations, risk management, trading psychology and disciplined decision-making."
};

const courses = [
  { number: "01", title: "Market Foundations", description: "Learn how instruments, exchanges, quotes, orders, liquidity and market sessions fit together.", level: "FOUNDATION", duration: "35–45 MIN", href: "/academy/market-foundations" },
  { number: "02", title: "Risk Management", description: "Understand risk budgets, position sizing, stop placement, drawdown and capital preservation.", level: "FOUNDATION", duration: "40–50 MIN", href: "/academy/risk-management" },
  { number: "03", title: "Trading Psychology", description: "Build repeatable routines for uncertainty, losses, bias, patience and disciplined review.", level: "PRACTICE", duration: "30–40 MIN", href: "/academy/trading-psychology" },
  { number: "04", title: "Seasoned Campaigners", description: "Study thesis, entry, risk, invalidation, scaling, exit and review through four operating styles.", level: "PRACTICE", duration: "45–60 MIN", href: "/academy/seasoned-campaigners" },
];

export default function AcademyPage() {
  return (
    <main className="academyLibrary">
      <header><a href="/">← NexTradeFinX</a><span>NEXLEARN · SELF-STUDY</span></header>
      <section className="academyLibraryHero">
        <small>BUILD KNOWLEDGE BEFORE EXPOSURE</small>
        <h1>Learn the market.<br/><em>Respect the risk.</em></h1>
        <p>Four structured courses take you from market language to disciplined decision-making. Study at your own pace, then use NexSim to practise with virtual capital.</p>
        <a className="primaryCta" href="/dashboard">Open NexSim practice →</a>
      </section>
      <section className="academyLibraryGrid">
        {courses.map(course => (
          <a className="academyCourseCard" href={course.href} key={course.number}>
            <span>{course.number} · {course.level}</span>
            <h2>{course.title}</h2>
            <p>{course.description}</p>
            <small>{course.duration} <b>OPEN COURSE →</b></small>
          </a>
        ))}
      </section>
      <footer>Learning progress is not yet synchronised to a server account. Course access is educational and does not unlock live trading.</footer>
    </main>
  );
}
