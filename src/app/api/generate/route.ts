import { env } from "@/lib/env"
import { parseJsonBody } from "@/lib/http/parse-json-body"
import { createEventStream, createEventStreamResponse } from "@/lib/sse/server"
import { streamRecommendations } from "@/features/analysis/server/llm/agent"
import { toFailure } from "@/features/analysis/server/llm/errors"
import { FAILURE_CODES, GenerateRequestSchema, type RunEvent } from "@/features/analysis/types"

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, GenerateRequestSchema)
  if (!parsed.ok) return parsed.response

  const { runId, briefing, priorities, messages } = parsed.data
  const timeout = AbortSignal.timeout(env.LLM_TIMEOUT_MS)
  const signal = AbortSignal.any([request.signal, timeout])

  const stream = createEventStream<RunEvent>({
    runId,
    signal: request.signal,
    execute: async ({ send }) => {
      try {
        let hasText = false
        for await (const text of streamRecommendations({
          briefing,
          priorities,
          messages,
          signal,
        })) {
          if (!text) continue
          hasText = true
          send("response.delta", { text })
        }
        if (signal.aborted) throw signal.reason

        if (hasText) send("run.completed", {})
        else
          send("run.failed", {
            code: FAILURE_CODES.emptyResponse,
            message: "The model returned an empty answer. Please try again.",
            retryable: true,
          })
      } catch (error) {
        // The client disconnected: nobody is listening and this is not a failure.
        if (request.signal.aborted) return
        console.error("generate failed", error)
        send("run.failed", toFailure(error, { timedOut: timeout.aborted }))
      }
    },
  })
  return createEventStreamResponse(stream)
}
