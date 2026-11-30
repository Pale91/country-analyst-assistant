type StreamEvent = { type: string; payload: unknown }

export type Send<TEvent extends StreamEvent> = <T extends TEvent["type"]>(
  type: T,
  payload: Extract<TEvent, { type: T }>["payload"],
) => void

type EndReason = "completed" | "failed" | "cancelled" | "aborted"

type EventStreamOptions<TEvent extends StreamEvent> = {
  runId: string
  // Only observed: when it aborts the stream closes. The stream never aborts it.
  signal?: AbortSignal
  execute: (context: { send: Send<TEvent> }) => Promise<void>
  onError?: (error: unknown) => void
  // Called exactly once. "cancelled" means the client stopped reading.
  onEnd?: (event: { reason: EndReason }) => void
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  // Stops proxies such as nginx from buffering, so deltas arrive as they are sent.
  "X-Accel-Buffering": "no",
}

/** The stream closes when `execute` resolves and errors when it throws. */
export function createEventStream<TEvent extends StreamEvent>({
  runId,
  signal,
  execute,
  onError,
  onEnd,
}: EventStreamOptions<TEvent>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let ended = false
  let seq = 0

  const end = (reason: EndReason) => {
    if (ended) return false
    ended = true
    signal?.removeEventListener("abort", abort)
    onEnd?.({ reason })
    return true
  }

  function abort() {
    if (end("aborted")) controller.close()
  }

  const send: Send<TEvent> = (type, payload) => {
    if (ended) return
    // Serialize before committing `seq`, so a payload that fails to serialize leaves no gap.
    // JSON.stringify never emits a raw newline, so one `data:` line per event is enough.
    const data = JSON.stringify({ runId, seq: seq + 1, type, payload })
    seq += 1
    controller.enqueue(encoder.encode(`data: ${data}\n\n`))
  }

  return new ReadableStream<Uint8Array>({
    async start(c) {
      controller = c
      if (signal?.aborted) return abort()
      signal?.addEventListener("abort", abort, { once: true })

      try {
        await execute({ send })
        if (end("completed")) controller.close()
      } catch (error) {
        // After an abort or cancel, a throw is the expected fallout, not a failure.
        if (ended) return
        onError?.(error)
        if (end("failed")) controller.error(error)
      }
    },
    cancel: () => void end("cancelled"),
  })
}

export function createEventStreamResponse(stream: ReadableStream<Uint8Array>): Response {
  return new Response(stream, { headers: SSE_HEADERS })
}
