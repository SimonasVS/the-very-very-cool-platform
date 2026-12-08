/**
 * Live Claude implementation of the LLM interface.
 *
 * - Model: claude-opus-5-5 by default (override with ANALYSIS_MODEL).
 * - Server-side fallbacks are on, so a rare safety decline is retried on
 *   Anthropic's recommended fallback model instead of failing the run.
 * - Structured outputs (Zod) for every analysis step, so results always parse.
 * - Every call reserves an estimated cost first and is charged its real cost
 *   after, so a run stops itself at its spend limit even with parallel calls.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { CostTracker } from "./cost";
import { BOUNDARY, type CitedText, type ContextBlock, type Effort, type LLM } from "./types";

const BETAS: Anthropic.Beta.AnthropicBeta[] = ["server-side-fallback-2026-07-01"];
const MAX_PAUSE_RESUMES = 3;
/** Typical cost of one call on Opus 5.5, held back while it runs. */
const ESTIMATE_USD = { research: 0.6, structured: 0.25 };

export class RefusalError extends Error {}

export class ClaudeLLM implements LLM {
  private client = new Anthropic();

  constructor(
    private readonly tracker: CostTracker,
    private readonly model: string = process.env.ANALYSIS_MODEL || "claude-opus-5-5",
    private readonly signal?: AbortSignal,
  ) {}

  async research({ system, prompt, maxSearches }: { system: string; prompt: string; maxSearches: number; label: string }): Promise<CitedText[]> {
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt }];
    const out: CitedText[] = [];
    let searchesLeft = maxSearches;
    let container: string | undefined;

    for (let i = 0; i <= MAX_PAUSE_RESUMES; i++) {
      const release = this.tracker.reserve(ESTIMATE_USD.research);
      let res: Anthropic.Beta.BetaMessage;
      try {
        res = await this.client.beta.messages
          .stream(
            {
              model: this.model,
              max_tokens: 64000,
              betas: BETAS,
              fallbacks: "default",
              system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
              output_config: { effort: "medium" },
              tools: [{ type: "web_search_20260318", name: "web_search", max_uses: Math.max(searchesLeft, 1) }],
              ...(container ? { container } : {}),
              messages,
            },
            { signal: this.signal },
          )
          .finalMessage();
      } finally {
        release();
      }
      this.tracker.add(res.model, res.usage);
      searchesLeft -= res.usage.server_tool_use?.web_search_requests ?? 0;
      container = res.container?.id ?? container;
      if (res.stop_reason === "refusal") throw new RefusalError("The model declined this research request.");

      let lastWasText = false;
      for (const block of res.content) {
        if (block.type !== "text") {
          if (lastWasText) out.push(BOUNDARY);
          lastWasText = false;
          continue;
        }
        const citations = (block.citations ?? [])
          .filter((c): c is Anthropic.Beta.BetaCitationsWebSearchResultLocation => c.type === "web_search_result_location")
          .map((c) => ({ url: c.url, title: c.title, quote: c.cited_text }));
        out.push({ text: block.text, citations });
        lastWasText = true;
      }
      out.push(BOUNDARY);
      if (res.stop_reason === "max_tokens") throw new Error("The research was cut off before it finished.");
      if (res.stop_reason !== "pause_turn") break;
      // Resume a paused server-side search loop: send the paused turn back unchanged.
      messages.push({ role: "assistant", content: res.content });
    }
    return out;
  }

  async structured<S extends z.ZodType>({
    system,
    context,
    task,
    schema,
    effort,
  }: {
    system: string;
    context: ContextBlock[];
    task: string;
    schema: S;
    effort: Effort;
    label: string;
  }): Promise<z.infer<S>> {
    const content: Anthropic.Beta.BetaContentBlockParam[] = context.map(toBlock);
    // Cache breakpoint after the shared context, so later calls in this run reuse it.
    if (content.length > 0) {
      const last = content[content.length - 1];
      content[content.length - 1] = { ...last, cache_control: { type: "ephemeral" } } as Anthropic.Beta.BetaContentBlockParam;
    }
    content.push({ type: "text", text: task });

    const release = this.tracker.reserve(ESTIMATE_USD.structured);
    let res: Anthropic.Beta.BetaMessage;
    try {
      res = await this.client.beta.messages
        .stream(
          {
            model: this.model,
            max_tokens: 32000,
            betas: BETAS,
            fallbacks: "default",
            system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
            output_config: { effort, format: betaZodOutputFormat(schema) },
            messages: [{ role: "user", content }],
          },
          { signal: this.signal },
        )
        .finalMessage();
    } finally {
      release();
    }
    this.tracker.add(res.model, res.usage);
    if (res.stop_reason === "refusal") throw new RefusalError("The model declined this analysis request.");
    if (res.stop_reason === "max_tokens") throw new Error("The analysis was cut off before it finished. Try again.");

    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return schema.parse(JSON.parse(text));
  }
}

function toBlock(b: ContextBlock): Anthropic.Beta.BetaContentBlockParam {
  switch (b.kind) {
    case "text":
      return { type: "text", text: b.text };
    case "pdf":
      return { type: "document", title: b.name, source: { type: "base64", media_type: "application/pdf", data: b.base64 } };
    case "image":
      return { type: "image", source: { type: "base64", media_type: b.mediaType, data: b.base64 } };
  }
}
