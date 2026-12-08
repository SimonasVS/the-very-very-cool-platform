/**
 * Record and replay. A live run can be recorded to a "cassette" (every model
 * response keyed by call label). Replaying the cassette runs the exact same
 * pipeline code without calling the API: used for the demo (instant, free and
 * still a real run) and for tests.
 */
import type { z } from "zod";
import type { CitedText, LLM } from "./types";

export type Cassette = {
  recordedAt: string;
  model: string;
  calls: Record<string, unknown>;
};

export class RecordingLLM implements LLM {
  readonly cassette: Cassette;

  constructor(
    private readonly inner: LLM,
    model: string,
  ) {
    this.cassette = { recordedAt: new Date().toISOString(), model, calls: {} };
  }

  async research(args: Parameters<LLM["research"]>[0]): Promise<CitedText[]> {
    const out = await this.inner.research(args);
    this.cassette.calls[args.label] = out;
    return out;
  }

  async structured<S extends z.ZodType>(args: Parameters<LLM["structured"]>[0] & { schema: S }): Promise<z.infer<S>> {
    const out = await this.inner.structured(args);
    this.cassette.calls[args.label] = out;
    return out;
  }
}

export class MissingRecordingError extends Error {}

export class ReplayLLM implements LLM {
  constructor(
    private readonly cassette: Cassette,
    /** Optional pause per call so a replay feels like a run (ms). */
    private readonly delayMs = 0,
  ) {}

  private async get(label: string): Promise<unknown> {
    if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
    if (!(label in this.cassette.calls)) throw new MissingRecordingError(`No recording for "${label}".`);
    return this.cassette.calls[label];
  }

  async research(args: Parameters<LLM["research"]>[0]): Promise<CitedText[]> {
    return (await this.get(args.label)) as CitedText[];
  }

  async structured<S extends z.ZodType>(args: Parameters<LLM["structured"]>[0] & { schema: S }): Promise<z.infer<S>> {
    return args.schema.parse(await this.get(args.label));
  }
}
