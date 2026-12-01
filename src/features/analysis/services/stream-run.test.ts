import { afterEach, describe, expect, it, vi } from "vitest"
import { streamRun } from "./stream-run"

const RUN_ID = "r1"

const sse = (event: object) => `data: ${JSON.stringify({ runId: RUN_ID, ...event })}\n\n`
const delta = (seq: number, text: string, runId = RUN_ID) =>
  sse({ runId, seq, type: "response.delta", payload: { text } })
const completed = (seq: number) => sse({ seq, type: "run.completed", payload: {} })

/** Mocks fetch with a stream that sends `chunks`, then closes unless `keepOpen`. Like real fetch, it errors on abort. */
function mockFetch(chunks: string[], { keepOpen = false } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const encoder = new TextEncoder()
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
          if (!keepOpen) controller.close()
          init.signal?.addEventListener("abort", () =>
            controller.error(new DOMException("Aborted", "AbortError")),
          )
        },
      })
      return new Response(body, { headers: { "Content-Type": "text/event-stream" } })
    }),
  )
}

function run(signal?: AbortSignal) {
  const onEvent = vi.fn()
  const result = streamRun("/api/test", { runId: RUN_ID }, { signal, onEvent })
  return { result, onEvent }
}

afterEach(() => vi.unstubAllGlobals())

describe("streamRun", () => {
  it("returns aborted when the user stops the run", async () => {
    mockFetch([delta(1, "Hello")], { keepOpen: true })
    const controller = new AbortController()
    const { result, onEvent } = run(controller.signal)

    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledOnce())
    controller.abort()

    expect(await result).toEqual({ status: "aborted" })
  })

  it("returns interrupted when the stream closes without a terminal event", async () => {
    mockFetch([delta(1, "Hello")])
    expect(await run().result).toEqual({ status: "interrupted" })
  })

  it("ignores events after a terminal event", async () => {
    mockFetch([delta(1, "Hello"), completed(2), delta(3, "late")])
    const { result, onEvent } = run()

    expect(await result).toEqual({ status: "completed" })
    expect(onEvent.mock.calls.map(([event]) => event.seq)).toEqual([1, 2])
  })

  it("drops events from another run and repeated seq numbers", async () => {
    mockFetch([
      delta(1, "a"),
      delta(2, "stale", "old-run"),
      delta(1, "repeat"),
      delta(2, "b"),
      completed(3),
    ])
    const { result, onEvent } = run()

    await result
    expect(onEvent.mock.calls.map(([event]) => event.payload.text ?? event.type)).toEqual([
      "a",
      "b",
      "run.completed",
    ])
  })

  it("handles events split across chunks and several events in one chunk", async () => {
    const first = delta(1, "Hello")
    mockFetch([first.slice(0, 10), first.slice(10) + delta(2, " world"), completed(3)])
    const { result, onEvent } = run()

    expect(await result).toEqual({ status: "completed" })
    expect(onEvent.mock.calls.map(([event]) => event.payload.text ?? event.type)).toEqual([
      "Hello",
      " world",
      "run.completed",
    ])
  })

  it("returns the payload of run.failed", async () => {
    const failure = { code: "rate_limited", message: "Slow down", retryable: true }
    mockFetch([sse({ seq: 1, type: "run.failed", payload: failure })])

    expect(await run().result).toEqual({ status: "failed", ...failure })
  })

  it("maps an HTTP error to failed using the server's message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ message: "briefing: too short" }, { status: 400 })),
    )

    expect(await run().result).toEqual({
      status: "failed",
      code: "http_400",
      message: "briefing: too short",
      retryable: false,
    })
  })
})
