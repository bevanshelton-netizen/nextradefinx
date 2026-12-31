import type { ReactNode } from "react";

export type CourseSection = {
  title: string;
  paragraphs: string[];
};

export default function CourseLayout({
  title,
  subtitle,
  level,
  duration,
  sections,
  exercise,
  nextHref,
  nextLabel,
}: {
  title: string;
  subtitle: string;
  level: string;
  duration: string;
  sections: CourseSection[];
  exercise: string;
  nextHref: string;
  nextLabel: string;
}) {
  return (
    <main className="academyCourse">
      <header className="academyCourseTop">
        <a href="/academy">← NexLearn course library</a>
        <a href="/">NexTradeFinX</a>
      </header>
      <section className="academyCourseHero">
        <small>NEXLEARN · FINANCIAL-MARKET EDUCATION</small>
        <p className="academyCourseMeta">{level} <span>·</span> {duration} <span>·</span> SELF-STUDY</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </section>
      <section className="academyCourseBody">
        {sections.map((section, index) => (
          <article key={section.title}>
            <span>LESSON {String(index + 1).padStart(2, "0")}</span>
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
          </article>
        ))}
      </section>
      <aside className="academyCourseExercise">
        <small>REFLECTION EXERCISE</small>
        <p>{exercise}</p>
      </aside>
      <footer className="academyCourseFooter">
        <p>Educational content only. This course does not provide personalised investment advice, live trade signals or a promise of financial results.</p>
        <a href={nextHref}>{nextLabel} →</a>
      </footer>
    </main>
  );
}
