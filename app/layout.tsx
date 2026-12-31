import type { Metadata } from "next";
import "./globals.css";
import "./dashboard.css";
import ShareButton from "./share-button";
import LearnerDriverPromo from "./learner-driver-promo";

export const metadata: Metadata = {
  title: {
    default: "NexTradeFinX | AI Market Intelligence & Trading Education",
    template: "%s | NexTradeFinX",
  },
  description: "Africa-built multilingual financial-market education, market intelligence and risk-first paper trading. Real-money execution is disabled.",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}<ShareButton /><LearnerDriverPromo /></body></html>;
}
