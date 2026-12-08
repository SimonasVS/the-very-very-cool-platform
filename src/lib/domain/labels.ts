/**
 * Display names and one-line explainers for every id the API returns, so the
 * front end never hard-codes theory text. Served by GET /api/meta.
 */
import type { ModuleId, Risk, Verdict } from "./schema";
import { ENTRY_MODES, MUST_STAY_SAME, PRODUCT_FORMS } from "./schema";
import { MODULE_SPECS } from "./theory";

type Label = { label: string; explainer: string };

export const VERDICT_LABELS: Record<Verdict, Label> = {
  go: { label: "Go", explainer: "No critical risk found. Launch as planned and watch the early warning signals." },
  adapt: { label: "Adapt", explainer: "The risks are known and so are the fixes. Change these things before launch." },
  test_first: { label: "Test first", explainer: "A critical assumption is still unproven. Run the cheap tests before you commit to scale." },
  kill: { label: "Kill", explainer: "The evidence says this will not work, and no affordable fix exists." },
};

export const RISK_LABELS: Record<Risk, Label> = {
  none: { label: "No risk found", explainer: "Nothing material came up." },
  low: { label: "Low", explainer: "Worth knowing, unlikely to sink the launch." },
  medium: { label: "Medium", explainer: "Plan for it." },
  high: { label: "High", explainer: "Could make the launch fail if ignored." },
  critical: { label: "Critical", explainer: "Likely to make the launch fail as planned." },
};

export const MODULE_LABELS: Record<ModuleId, Label & { cage: string }> = Object.fromEntries(
  Object.entries(MODULE_SPECS).map(([id, s]) => [id, { label: s.title, explainer: s.question, cage: s.cage }]),
) as Record<ModuleId, Label & { cage: string }>;

export const CAGE_LABELS: Record<string, Label> = {
  cultural: { label: "Cultural distance", explainer: "Habits, taste, language, values and attitudes to foreign brands." },
  administrative: { label: "Administrative distance", explainer: "Rules, licences, standards and trade barriers." },
  geographic: { label: "Geographic distance", explainer: "Physical distance, climate, infrastructure and logistics." },
  economic: { label: "Economic distance", explainer: "Incomes, price levels, costs and willingness to pay." },
  cross: { label: "Across dimensions", explainer: "Looks at several kinds of distance together." },
};

export const ROGERS_LABELS: Record<string, Label> = {
  relativeAdvantage: { label: "Relative advantage", explainer: "Is it clearly better than what people here already use?" },
  compatibility: { label: "Compatibility", explainer: "Does it fit local habits, values and rituals?" },
  complexity: { label: "Simplicity", explainer: "Is it easy to understand and start using? (higher is simpler)" },
  trialability: { label: "Trialability", explainer: "Can people try it cheaply before committing?" },
  observability: { label: "Observability", explainer: "Can others see it used, including online?" },
};

export const INNOVATION_LABELS: Record<string, Label> = {
  product: { label: "Product change", explainer: "Change what you offer." },
  process: { label: "Process change", explainer: "Change how you make or deliver it." },
  position: { label: "Position change", explainer: "Change who it is for, when it is used and how it is framed." },
  paradigm: { label: "Business model change", explainer: "Change the underlying model, such as partnering or licensing." },
};

export const PROTOTYPE_LABELS: Record<string, Label> = {
  role: { label: "Fit test", explainer: "Does it fit into people's lives here? (Houde and Hill: role)" },
  look_and_feel: { label: "Experience test", explainer: "Does the experience land with local senses and taste? (look and feel)" },
  implementation: { label: "Delivery test", explainer: "Can we deliver it here at this cost? (implementation)" },
  integration: { label: "Small pilot", explainer: "Everything together, at small scale. (integration)" },
};

export const OPTION_LABELS = {
  entryMode: Object.fromEntries(
    ENTRY_MODES.map((m) => [
      m,
      {
        wholly_owned: "Our own stores or company",
        joint_venture: "Joint venture with a local partner",
        franchise: "Franchise to a local operator",
        licensing: "License the brand or product",
        export_distributor: "Export through a local distributor",
        ecommerce_direct: "Sell online, direct",
        acquire_local: "Buy a local business",
        invest_in_local: "Invest in a local business",
        undecided: "Not decided yet",
      }[m],
    ]),
  ),
  mustStaySame: Object.fromEntries(
    MUST_STAY_SAME.map((m) => [
      m,
      {
        product_recipe_or_spec: "The product itself (recipe or spec)",
        brand_name: "The brand name",
        price_tier: "The price tier",
        store_or_channel_format: "The store or channel format",
        customer_experience: "The customer experience",
        supply_chain: "The supply chain",
        none: "Nothing, we are open to change",
      }[m],
    ]),
  ),
  productForm: Object.fromEntries(PRODUCT_FORMS.map((m) => [m, { physical: "Physical product", digital: "Digital product", service: "Service", mixed: "A mix" }[m]])),
};
