type StreamEvent = { type: string; payload: unknown }

type EventStreamOptions<TEvent extends StreamEvent> = {
  runId: string
  terminalTypes: readonly TEvent["type"][]
  signal: AbortSignal
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  // Stops proxies such as nginx from buffering, so deltas arrive as they are sent.
  "X-Accel-Buffering": "no",
}

export function createEventStream<TEvent extends StreamEvent>({
  runId,
  terminalTypes,
  signal,
}: EventStreamOptions<TEvent>) {
  const encoder = new TextEncoder()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let seq = 0
  let closed = false

  const close = () => {
    if (closed) return
    closed = true
    controller.close()
  }

  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c
    },
    // Called when the client disconnects.
    cancel() {
      closed = true
    },
  })

  signal.addEventListener("abort", close, { once: true })

  function send<T extends TEvent["type"]>(type: T, payload: Extract<TEvent, { type: T }>["payload"]) {
    if (closed) return
    seq += 1
    // JSON.stringify never emits a raw newline, so one `data:` line per event is enough.
    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ runId, seq, type, payload })}\n\n`))
    if (terminalTypes.includes(type)) close()
  }

  return {
    response: new Response(body, { headers: SSE_HEADERS }),
    send,
    isClosed: () => closed,
  }
}
