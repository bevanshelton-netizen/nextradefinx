import type { Metadata } from "next";
import CourseLayout from "../course-layout";

export const metadata: Metadata = {
  title: "Risk Management",
  description: "Learn position sizing, risk budgets, stop placement, daily loss limits and drawdown control."
};

export default function RiskManagementPage() {
  return <CourseLayout
    title="Risk Management"
    subtitle="The first job of a trading process is to survive uncertainty. Define what can be lost before thinking about what might be gained."
    level="FOUNDATION"
    duration="40–50 MIN"
    sections={[
      { title: "Risk is a decision made before entry", paragraphs: [
        "A trade idea is incomplete until the trader can explain where the thesis is invalidated, how much capital is exposed and what conditions would prevent entry. The potential reward is only one part of the decision. The possibility of loss, the quality of the evidence and the effect on the wider portfolio matter just as much.",
        "A stop level is a planned exit point, not a guarantee of the final loss. Markets can gap, liquidity can disappear and execution can be delayed. Real losses can exceed the amount estimated from the distance between entry and stop."
      ]},
      { title: "Position sizing turns a budget into units", paragraphs: [
        "A basic position-sizing calculation divides the planned cash risk by the loss per unit if the stop is reached. If a hypothetical practice account has R100,000 and its educational risk ceiling is 0.25%, the planned risk budget is R250. If the entry-to-stop distance is R5 per unit, the simple calculation produces 50 units before fees, spread, slippage, contract multipliers or currency conversion are considered.",
        "This is a teaching example, not a recommendation to trade a particular size. Real instruments can have contract multipliers, minimum lots, margin requirements and currency effects that change the calculation. If those details are unknown, the size is unknown too."
      ]},
      { title: "Stops must represent invalidation", paragraphs: [
        "A stop should be connected to the reason for the trade. If a long thesis depends on a support level holding, the stop belongs where that thesis is no longer valid, not at a random distance chosen to make the position larger. A short thesis needs the equivalent logic on the opposite side.",
        "Widening a stop after entry increases exposure and changes the original plan. Moving a stop to reduce risk may be sensible if the method allows it, but removing it because a loss is uncomfortable is not risk management."
      ]},
      { title: "Daily loss and portfolio drawdown", paragraphs: [
        "A daily loss limit is a circuit breaker. It is designed to stop new risk after a defined loss threshold is reached, allowing the trader to review conditions rather than trying to recover immediately. A portfolio drawdown measures the decline from a previous equity peak and helps reveal whether a strategy is damaging capital over time.",
        "A single trade can be small while the combined exposure across correlated instruments is large. Several positions linked to the same currency, sector or macro factor may all lose together. Risk review therefore needs to consider total exposure, not only the risk shown on each individual ticket."
      ]},
      { title: "Protect essential capital", paragraphs: [
        "Trading capital must be money that can be lost without endangering essential commitments. Do not use borrowed funds, emergency savings, rent, food, healthcare, education money, debt repayments or business operating cash. Financial pressure is a reason to reduce risk or step away, never a reason to increase it.",
        "Leverage magnifies both gains and losses and can create obligations beyond the initial amount deposited, depending on the product and jurisdiction. Understand margin, liquidation, financing, counterparty and custody risks before considering any leveraged product."
      ]},
      { title: "A journal makes risk measurable", paragraphs: [
        "Record the instrument, thesis, entry, stop, target, size, exit, reason, realised result and the decision process. Where the data exists, also record maximum adverse and favourable excursion, fees, spread, slippage and the effect on drawdown. Missing evidence should be labelled as missing rather than guessed.",
        "Review a meaningful series of trades across different market conditions. A profitable week, a small sample or a simulated return does not prove that a strategy has a durable edge. Validation should use chronological out-of-sample data and realistic costs before any live consideration."
      ]}
    ]}
    exercise="Write a risk plan for a hypothetical practice trade: account equity, maximum risk percentage, cash risk budget, instrument-specific value per unit, entry, invalidation stop, target, total exposure and the condition that would make you stop trading for the day. Explain why the planned loss would be affordable even if it occurred."
    nextHref="/academy/trading-psychology"
    nextLabel="Continue to Trading Psychology"
  />;
}
