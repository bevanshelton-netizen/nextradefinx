import type { Metadata } from "next";
import CourseLayout from "../course-layout";

export const metadata: Metadata = {
  title: "Market Foundations",
  description: "Understand financial instruments, exchanges, quotes, order types, liquidity and market sessions."
};

export default function MarketFoundationsPage() {
  return <CourseLayout
    title="Market Foundations"
    subtitle="Understand what is being traded, how prices are formed, and why the market structure matters before a chart pattern ever appears."
    level="FOUNDATION"
    duration="35–45 MIN"
    sections={[
      { title: "A market is a meeting place", paragraphs: [
        "A financial market is a system through which participants exchange claims, currencies, commodities or other assets. It is not simply a moving line on a screen. Every quoted price sits inside a market structure: participants, rules, trading hours, liquidity, settlement arrangements and information flows.",
        "An exchange provides a venue and rulebook for eligible instruments. Other markets, including much of foreign exchange, operate through networks of dealers and liquidity providers rather than one central order book. The structure affects transparency, trading hours, transaction costs and the reliability of displayed prices."
      ]},
      { title: "Know the instrument", paragraphs: [
        "An equity represents ownership in a company. An index measures the performance of a defined basket and is not itself the same thing as a share. A currency pair expresses the value of one currency relative to another. Bonds represent debt claims, while commodities refer to physical goods or contracts linked to them. Digital assets have their own custody, market-structure and regulatory risks.",
        "Before studying a price chart, identify exactly what the symbol represents, the currency in which it is quoted, the contract size, trading hours, settlement method and whether the displayed product is a cash instrument, derivative or exchange-traded product."
      ]},
      { title: "Read a quote correctly", paragraphs: [
        "A quote commonly shows a bid and an ask. The bid is the price at which a buyer is currently willing to buy; the ask is the price at which a seller is currently willing to sell. The difference is the spread. A last-traded price is the price of a previous transaction, not necessarily the price available to you now.",
        "A chart may display a midpoint, last trade, bid or ask depending on the provider and instrument. Different providers can show slightly different values. Always inspect the quote convention and timestamp before comparing two screens."
      ]},
      { title: "Orders and execution", paragraphs: [
        "A market order seeks execution as soon as possible at the best available prices, but the final price is not guaranteed. A limit order specifies the worst price at which the trader is willing to buy or sell; it may never execute. A stop order becomes active when its trigger condition is reached, but a gap or fast market can produce a fill far from the trigger.",
        "Order types are instructions, not insurance. The interaction between order type, liquidity, spread, volatility and market rules determines what actually happens. A paper simulation simplifies these details and should never be mistaken for a broker execution record."
      ]},
      { title: "Liquidity, volatility and sessions", paragraphs: [
        "Liquidity describes how easily an instrument can be traded without causing a large price change. A deep market usually has substantial resting interest near the current price; a thin market can move sharply when a relatively small order arrives. Volatility describes the scale and speed of price movement, not whether the movement is favourable.",
        "Markets also have sessions and calendars. The opening, closing, overlap of global sessions, holidays and major announcements can change spreads and volatility. A strategy that behaves well in one session may behave differently in another. Always check the actual exchange calendar and instrument specifications."
      ]},
      { title: "Market information has a timestamp", paragraphs: [
        "A price without a timestamp is incomplete information. Some market displays are real-time, while others are delayed by exchange rules, licensing terms or provider limitations. NexTradeFinX market widgets may be delayed or unavailable, and this course does not promise executable prices.",
        "Use authoritative exchange or broker sources to verify material facts. Do not infer a current market price from an old screenshot, an AI response or a chart that does not clearly show its timestamp and quote convention."
      ]}
    ]}
    exercise="Choose one instrument you want to understand. Write down its exact name and symbol, asset type, exchange or market structure, quote currency, normal trading session, bid/ask convention and the official source where you would verify its contract specifications."
    nextHref="/academy/risk-management"
    nextLabel="Continue to Risk Management"
  />;
}
