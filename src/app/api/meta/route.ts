import {
  CAGE_LABELS,
  INNOVATION_LABELS,
  MODULE_LABELS,
  OPTION_LABELS,
  PROTOTYPE_LABELS,
  RISK_LABELS,
  ROGERS_LABELS,
  VERDICT_LABELS,
} from "@/lib/domain/labels";
import { HARD_MINIMUM } from "@/lib/domain/sufficiency";
import { MAX_MARKETS } from "@/lib/pipeline/run";
import { DEMO_CASES } from "@/lib/demo";

/** GET -> every display label, option list and limit the front end needs. Static. */
export function GET() {
  return Response.json({
    verdicts: VERDICT_LABELS,
    risks: RISK_LABELS,
    modules: MODULE_LABELS,
    cage: CAGE_LABELS,
    rogers: ROGERS_LABELS,
    innovationTypes: INNOVATION_LABELS,
    prototypeTypes: PROTOTYPE_LABELS,
    options: OPTION_LABELS,
    hardMinimum: HARD_MINIMUM.map((c) => ({ field: c.key, label: c.label })),
    limits: { maxMarkets: MAX_MARKETS, maxFiles: 5, maxTotalUploadMb: 20 },
    demos: Object.entries(DEMO_CASES).map(([id, d]) => ({ id, title: d.title, note: d.note })),
  });
}
