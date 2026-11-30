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
  // Aborted once the stream is done for any reason; pass it to upstream work (e.g. the LLM call).
  const done = new AbortController()
  let controller!: ReadableStreamDefaultController<Uint8Array>
  let seq = 0

  const finish = () => {
    if (done.signal.aborted) return
    signal.removeEventListener("abort", close)
    done.abort()
  }

  function close() {
    if (done.signal.aborted) return
    finish()
    controller.close()
  }

  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c
    },
    // Called when the client disconnects; the stream is already closed for us.
    cancel: finish,
  })

  if (signal.aborted) close()
  else signal.addEventListener("abort", close, { once: true })

  function send<T extends TEvent["type"]>(type: T, payload: Extract<TEvent, { type: T }>["payload"]) {
    if (done.signal.aborted) return
    // Serialize before committing `seq`, so a payload that fails to serialize leaves no gap.
    // JSON.stringify never emits a raw newline, so one `data:` line per event is enough.
    const data = JSON.stringify({ runId, seq: seq + 1, type, payload })
    seq += 1
    controller.enqueue(encoder.encode(`data: ${data}\n\n`))
    if (terminalTypes.includes(type)) close()
  }

  return {
    response: new Response(body, { headers: SSE_HEADERS }),
    send,
    signal: done.signal,
  }
}
