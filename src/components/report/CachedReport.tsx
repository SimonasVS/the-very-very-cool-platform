"use client";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { cachedRaw, cachedReport } from "@/lib/client/report-cache";
import type { Report, Verdict } from "@/lib/domain/schema";
import { mergeReports } from "@/lib/report-merge";
import { ChecksFlow } from "./ChecksFlow";
import { ReportView } from "./ReportView";

/**
 * Shows the server's file, filled in with any final verdict only the browser's copy has.
 * On Vercel the server may not have the file at all; then the browser's copy is used.
 */
function useReport(runId: string, server: Report | null) {
  // The raw string is a stable snapshot; null on the server and before hydration.
  const raw = useSyncExternalStore(
    noop,
    () => (cachedRaw(runId) ?? ""),
    () => null,
  );
  const cached = useMemo(() => (raw ? cachedReport(runId) : null), [raw, runId]);
  const report = useMemo(() => (cached && server ? mergeReports(server, cached) : (cached ?? server)), [cached, server]);
  // Remount only when a verdict actually changes, not when the same report arrives from another source.
  const from = report ? report.markets.map((m) => m.finalVerdict?.verdict ?? "-").join() : "";
  return { report, from, checked: raw !== null };
}

const noop = () => () => {};

function Missing() {
  return (
    <div className="mx-auto max-w-[1200px] px-5 py-24 text-cream-2 sm:px-8 lg:px-12">
      <h1 className="text-2xl font-semibold text-cream">This plan is not on this device</h1>
      <p className="mt-3 max-w-prose">Plans are kept in the browser that made them. Run it again, or open one of the recorded demos.</p>
      <Link href="/demo" className="mt-6 inline-flex rounded-btn btn-primary px-5 py-3 text-sm font-semibold">
        See the demos
      </Link>
    </div>
  );
}

const Loading = () => <div className="mx-auto max-w-[1200px] px-5 py-24 text-cream-3 sm:px-8 lg:px-12">Loading the plan…</div>;

export function CachedReportView({ runId, server, changedFrom, initialMarket }: { runId: string; server: Report | null; changedFrom?: Verdict; initialMarket?: string }) {
  const { report, from, checked } = useReport(runId, server);
  if (!report) return checked ? <Missing /> : <Loading />;
  return <ReportView key={from} report={report} changedFrom={changedFrom} initialMarket={initialMarket} />;
}

export function CachedChecksFlow({ runId, server, market }: { runId: string; server: Report | null; market?: string }) {
  const { report, from, checked } = useReport(runId, server);
  const mr = report?.markets.find((m) => m.market === market) ?? report?.markets[0];
  if (!report || !mr) return checked ? <Missing /> : <Loading />;
  return <ChecksFlow key={from} report={report} market={mr} />;
}
