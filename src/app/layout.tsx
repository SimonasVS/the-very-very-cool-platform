import type { Metadata } from "next";
import { Anton, Condiment, Instrument_Sans } from "next/font/google";
import { PlanProvider } from "@/components/plan";
import "./globals.css";

const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
const condiment = Condiment({ variable: "--font-condiment", weight: "400", subsets: ["latin"] });
const sans = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "LaunchLab: will your product fit there?",
  description: "An AI analyst that tests whether your product fits a new country's habits, and plans the cheap tests to run before you launch.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anton.variable} ${condiment.variable} ${sans.variable}`}>
      <body>
        <PlanProvider>{children}</PlanProvider>
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
