import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Nav } from "@/components/Nav";
import { ChecksFlow } from "@/components/report/ChecksFlow";
import { loadReport } from "@/lib/store";

export const metadata = { title: "Local checks · LaunchLab" };

async function Body({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ market?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const report = await loadReport(id);
  const market = report?.markets.find((m) => m.market === sp.market) ?? report?.markets[0];
  if (!report || !market) notFound();
  return <ChecksFlow report={report} market={market} />;
}

export default function ChecksPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ market?: string }> }) {
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[radial-gradient(100%_50%_at_20%_0%,#0a1c6b_0%,#010828_60%)]">
      <Nav />
      <Suspense>
        <Body {...props} />
      </Suspense>
    </main>
  );
}
