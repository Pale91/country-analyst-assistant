import { readEvents } from "@/lib/sse/client"
import { type EventPayload, type RunEvent, RunEventSchema, isTerminalEvent } from "../types"

export type RunResult =
  | { status: "completed" }
  | ({ status: "failed" } & EventPayload<"run.failed">)
  | { status: "aborted" }
  | { status: "interrupted" }

type StreamRunOptions = {
  signal?: AbortSignal
  onEvent: (event: RunEvent) => void
}

/** POSTs `body` and forwards its events until a terminal one. Never throws. */
export async function streamRun<TBody extends { runId: string }>(
  url: string,
  body: TBody,
  { signal, onEvent }: StreamRunOptions,
): Promise<RunResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    })

    if (!response.ok || !response.body) {
      return {
        status: "failed",
        code: `http_${response.status}`,
        message: await readErrorMessage(response),
        retryable: response.status === 429 || response.status >= 500,
      }
    }

    let lastSeq = 0
    for await (const event of readEvents(response.body, RunEventSchema.parse)) {
      if (event.runId !== body.runId || event.seq <= lastSeq) continue
      lastSeq = event.seq
      onEvent(event)

      if (isTerminalEvent(event)) {
        return event.type === "run.completed"
          ? { status: "completed" }
          : { status: "failed", ...event.payload }
      }
    }
    // The stream closed without a terminal event.
    return { status: signal?.aborted ? "aborted" : "interrupted" }
  } catch {
    // Network errors, aborts and malformed events all land here.
    return { status: signal?.aborted ? "aborted" : "interrupted" }
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json()
    if (typeof data?.message === "string") return data.message
  } catch {}
  return response.statusText || "Request failed"
}
