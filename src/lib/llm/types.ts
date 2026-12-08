import type { z } from "zod";

/** A piece of research text, with the web sources the model cited for it. */
export type CitedText = {
  text: string;
  citations: { url: string; title: string | null; quote: string }[];
};

/** Marks a break between text pieces (a search or a resumed turn happened in between). */
export const BOUNDARY: CitedText = { text: "\u241E", citations: [] };

export type ContextBlock =
  | { kind: "text"; text: string }
  | { kind: "pdf"; base64: string; name: string }
  | { kind: "image"; base64: string; mediaType: "image/png" | "image/jpeg" | "image/webp" | "image/gif"; name: string };

export type Effort = "low" | "medium" | "high";

/**
 * Everything the pipeline needs from a language model. Two implementations:
 * the live Claude client, and a recorded one for tests and the demo replay.
 */
export interface LLM {
  /** Web research. Returns the answer as text pieces with their citations. */
  research(args: { system: string; prompt: string; maxSearches: number; label: string }): Promise<CitedText[]>;

  /**
   * One structured call. `context` is the large shared part of the prompt
   * (cached across calls); `task` is the short instruction that varies.
   */
  structured<S extends z.ZodType>(args: {
    system: string;
    context: ContextBlock[];
    task: string;
    schema: S;
    effort: Effort;
    label: string;
  }): Promise<z.infer<S>>;
}
