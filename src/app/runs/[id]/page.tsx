import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { ReportView } from "@/components/report/ReportView";
import { VERDICTS, type Verdict } from "@/lib/domain/schema";
import { loadReport } from "@/lib/store";

export const metadata = { title: "Your plan · LaunchLab" };

async function Body({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; market?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const report = await loadReport(id);
  if (!report) notFound();
  const from = VERDICTS.includes(sp.from as Verdict) ? (sp.from as Verdict) : undefined;
  return <ReportView report={report} changedFrom={from} initialMarket={sp.market} />;
}

export default function RunReportPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; market?: string }> }) {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_50%_at_80%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <Suspense fallback={<div className="mx-auto max-w-[1200px] px-5 py-24 text-cream-3 sm:px-8 lg:px-12">Loading the plan…</div>}>
        <Body {...props} />
      </Suspense>
    </main>
  );
}
