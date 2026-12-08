/**
 * Live Claude implementation of the LLM interface.
 *
 * - Model: claude-opus-5-5 by default (override with ANALYSIS_MODEL).
 * - Server-side fallbacks are on, so a rare safety decline is retried on
 *   Anthropic's recommended fallback model instead of failing the run.
 * - Structured outputs (Zod) for every analysis step, so results always parse.
 * - Every call goes through the CostTracker, which stops the run at its limit.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import type { CostTracker } from "./cost";
import type { CitedText, ContextBlock, Effort, LLM } from "./types";

const BETAS: Anthropic.Beta.AnthropicBeta[] = ["server-side-fallback-2026-07-01"];
const MAX_PAUSE_RESUMES = 3;

export class RefusalError extends Error {}

export class ClaudeLLM implements LLM {
  private client = new Anthropic();

  constructor(
    private readonly tracker: CostTracker,
    private readonly model: string = process.env.ANALYSIS_MODEL || "claude-opus-5-5",
  ) {}

  async research({ system, prompt, maxSearches }: { system: string; prompt: string; maxSearches: number; label: string }): Promise<CitedText[]> {
    const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: prompt }];
    const out: CitedText[] = [];

    for (let i = 0; i <= MAX_PAUSE_RESUMES; i++) {
      this.tracker.assertWithinBudget();
      const res = await this.client.beta.messages
        .stream({
          model: this.model,
          max_tokens: 16000,
          betas: BETAS,
          fallbacks: "default",
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          output_config: { effort: "medium" },
          tools: [{ type: "web_search_20260318", name: "web_search", max_uses: maxSearches }],
          messages,
        })
        .finalMessage();
      this.tracker.add(res.model, res.usage);
      if (res.stop_reason === "refusal") throw new RefusalError("The model declined this research request.");

      for (const block of res.content) {
        if (block.type !== "text") continue;
        const citations = (block.citations ?? [])
          .filter((c): c is Anthropic.Beta.BetaCitationsWebSearchResultLocation => c.type === "web_search_result_location")
          .map((c) => ({ url: c.url, title: c.title, quote: c.cited_text }));
        out.push({ text: block.text, citations });
      }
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
    this.tracker.assertWithinBudget();
    const content: Anthropic.Beta.BetaContentBlockParam[] = context.map(toBlock);
    // Cache breakpoint after the shared context, so later calls in this run reuse it.
    if (content.length > 0) {
      const last = content[content.length - 1];
      content[content.length - 1] = { ...last, cache_control: { type: "ephemeral" } } as Anthropic.Beta.BetaContentBlockParam;
    }
    content.push({ type: "text", text: task });

    const res = await this.client.beta.messages
      .stream({
        model: this.model,
        max_tokens: 32000,
        betas: BETAS,
        fallbacks: "default",
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        output_config: { effort, format: betaZodOutputFormat(schema) },
        messages: [{ role: "user", content }],
      })
      .finalMessage();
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
