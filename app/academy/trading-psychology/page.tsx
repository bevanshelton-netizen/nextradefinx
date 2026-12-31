import type { Metadata } from "next";
import CourseLayout from "../course-layout";

export const metadata: Metadata = {
  title: "Trading Psychology",
  description: "Build disciplined routines for uncertainty, cognitive bias, losses, patience and decision review."
};

export default function TradingPsychologyPage() {
  return <CourseLayout
    title="Trading Psychology"
    subtitle="A disciplined trader does not remove emotion. A disciplined process prevents emotion from silently rewriting the rules."
    level="PRACTICE"
    duration="30–40 MIN"
    sections={[
      { title: "Uncertainty is part of the work", paragraphs: [
        "Markets do not provide certainty on demand. A sound decision can lose money, and a careless decision can make money by chance. Confusing outcome with decision quality teaches the wrong lesson. Review what was known at the time, whether the plan was followed and whether the risk was acceptable.",
        "The aim is not to predict every move. It is to create a repeatable process that responds to evidence, limits damage when wrong and remains open to new information."
      ]},
      { title: "Recognise the common traps", paragraphs: [
        "FOMO encourages entry after a move has already happened. Confirmation bias makes a trader search for evidence that supports an existing position while ignoring contradictory facts. Recency bias gives the latest result too much weight. Loss aversion can cause a trader to hold a losing position too long because closing it makes the loss feel real.",
        "Overconfidence can follow a winning streak, while revenge trading can follow a loss. These patterns are not proof that someone lacks character; they are predictable pressures that should be anticipated in the trading routine."
      ]},
      { title: "Build a pre-trade routine", paragraphs: [
        "Before entering a practice trade, state the instrument, timeframe, thesis, trigger, invalidation point, size, target and maximum planned risk. Identify what information would change the decision. If the entry condition is absent, do not manufacture a trade merely to remain active.",
        "A checklist is most useful when it is short enough to follow consistently and specific enough to catch the mistakes that matter. The checklist should be completed before the order or simulated position, not reconstructed afterwards."
      ]},
      { title: "Respond to losses without revenge", paragraphs: [
        "A loss is an outcome to record, not an instruction to immediately trade again. After a loss, pause and compare the actual decision with the written plan. If the daily loss limit has been reached, stop opening new positions. Do not increase size to recover the amount or change the rules to make the next trade look more attractive.",
        "A cooling-off period, a written review and a return to study can protect the trader from turning one ordinary loss into a sequence of emotional decisions."
      ]},
      { title: "Patience is an active decision", paragraphs: [
        "Not trading is a valid decision when the evidence is incomplete, the spread is poor, the market is unusually uncertain or the setup does not meet the plan. Activity is not the same as progress. A good process may produce long periods of waiting.",
        "A trader should also recognise when personal circumstances are affecting judgement. Fatigue, financial pressure, conflict and distraction can reduce the quality of decisions. The appropriate response may be to stop and return later."
      ]},
      { title: "Review behaviour, not just profit", paragraphs: [
        "At the end of a session, review whether the plan was followed, whether risk stayed within limits, whether entries were patient and whether exits were consistent with the thesis. Separate analytical errors from execution errors and from random outcomes.",
        "Use a journal to identify repeated behaviours. If the evidence shows that a particular situation leads to poor decisions, change the process before risking more capital. A score should only be calculated from transparent, verified records; an attractive number without evidence is not a measure of skill."
      ]}
    ]}
    exercise="Create a one-page personal trading routine with a pre-trade checklist, a daily stop condition, a post-loss cooling-off rule and a short end-of-day review. Include one situation in which your rule says not to trade."
    nextHref="/academy/seasoned-campaigners"
    nextLabel="Study the Seasoned Campaigners playbooks"
  />;
}
