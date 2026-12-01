import { http, HttpResponse } from "msw"
import { setupServer } from "msw/node"
import { afterAll, afterEach, beforeAll, vi } from "vitest"
import type { AnalyzeRequest, EventPayload, GenerateRequest, RunEventType } from "../types"

/** One request to a mocked endpoint. The test sends its events one at a time. */
export type MockRun<TBody> = {
  body: TBody
  /** Aborts when the client stops reading, as a real request would. */
  signal: AbortSignal
  send: <T extends RunEventType>(type: T, payload: EventPayload<T>) => void
  /** Ends the stream without a terminal event. */
  close: () => void
}

const encoder = new TextEncoder()

function mockStreamEndpoint<TBody extends { runId: string }>(path: string) {
  const runs: MockRun<TBody>[] = []

  const handler = http.post(path, async ({ request }) => {
    const body = (await request.json()) as TBody
    let controller!: ReadableStreamDefaultController<Uint8Array>
    const stream = new ReadableStream<Uint8Array>({
      start: (c) => void (controller = c),
    })
    request.signal.addEventListener("abort", () =>
      controller.error(new DOMException("Aborted", "AbortError")),
    )

    let seq = 0
    const run: MockRun<TBody> = {
      body,
      signal: request.signal,
      send: (type, payload) => {
        seq += 1
        const data = JSON.stringify({ runId: body.runId, seq, type, payload })
        controller.enqueue(encoder.encode(`data: ${data}\n\n`))
      },
      close: () => controller.close(),
    }
    runs.push(run)

    return new HttpResponse(stream, { headers: { "Content-Type": "text/event-stream" } })
  })

  return {
    handler,
    /** Waits for the app's next request to this endpoint, in order. */
    getRun: () =>
      vi.waitFor(() => {
        const run = runs.shift()
        if (!run) throw new Error(`No request to ${path} yet`)
        return run
      }),
    reset: () => void (runs.length = 0),
  }
}

/** Mocks both endpoints for the tests in the calling file. */
export function mockApi() {
  const analyze = mockStreamEndpoint<AnalyzeRequest>("/api/analyze")
  const generate = mockStreamEndpoint<GenerateRequest>("/api/generate")
  const server = setupServer(analyze.handler, generate.handler)

  beforeAll(() => server.listen({ onUnhandledFrame: "error" }))
  afterEach(() => {
    analyze.reset()
    generate.reset()
  })
  afterAll(() => server.close())

  return { analyze, generate }
}
