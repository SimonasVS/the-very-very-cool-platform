import type { RunEvent } from "../domain/schema";

const HEARTBEAT_MS = 15_000;

/**
 * Server-Sent Events response. `work` receives an emit function; whatever it
 * throws is sent as an error event. A comment line is sent every 15 seconds so
 * proxies do not close the stream during long research steps. If the browser
 * disconnects, the work keeps going (on a long-running server) and its result
 * is still saved.
 */
export function sseResponse(work: (emit: (e: RunEvent) => void) => Promise<void>): Response {
  const encoder = new TextEncoder();
  let open = true;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const stream = new ReadableStream({
    async start(controller) {
      const write = (s: string) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(s));
        } catch {
          open = false;
        }
      };
      const emit = (e: RunEvent) => write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
      heartbeat = setInterval(() => write(": ping\n\n"), HEARTBEAT_MS);
      try {
        await work(emit);
      } catch (err) {
        emit({ type: "error", message: err instanceof Error ? err.message : "Something went wrong.", code: "unknown", retryable: true });
      } finally {
        clearInterval(heartbeat);
        if (open) controller.close();
        open = false;
      }
    },
    cancel() {
      open = false;
      clearInterval(heartbeat);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export function jsonError(status: number, message: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error: message, ...extra }, { status });
}
