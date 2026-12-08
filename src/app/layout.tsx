import type { Metadata } from "next";
import { Anton, Bricolage_Grotesque, Condiment, Instrument_Sans } from "next/font/google";
import { PlanProvider } from "@/components/plan";
import "./globals.css";

const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
const condiment = Condiment({ variable: "--font-condiment", weight: "400", subsets: ["latin"] });
// Report display face: a variable grotesque with real weight, plus optical-size and width axes for tight display setting.
const head = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], axes: ["opsz", "wdth"] });
const sans = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Pre-Game: win before you play",
  description: "An AI analyst that tests whether your product fits a new country's habits, and plans the cheap tests to run before you launch.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anton.variable} ${condiment.variable} ${head.variable} ${sans.variable}`}>
      <body>
        <PlanProvider>{children}</PlanProvider>
        <div className="grain" aria-hidden="true" />
      </body>
    </html>
  );
}
