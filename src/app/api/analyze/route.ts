import { parseJsonBody } from "@/lib/http/parse-json-body"
import { createEventStream, createEventStreamResponse } from "@/lib/sse/server"
import { runAnalysis } from "@/features/analysis/server/analyze"
import { AnalyzeRequestSchema, FAILURE_CODES, type RunEvent } from "@/features/analysis/types"

export async function POST(request: Request) {
  const parsed = await parseJsonBody(request, AnalyzeRequestSchema)
  if (!parsed.ok) return parsed.response

  const { runId, briefing } = parsed.data
  const stream = createEventStream<RunEvent>({
    runId,
    signal: request.signal,
    execute: async ({ send }) => {
      try {
        await runAnalysis(briefing, { send, signal: request.signal })
      } catch (error) {
        // The client disconnected: nobody is listening and this is not a failure.
        if (request.signal.aborted) return
        console.error("analyze failed", error)
        send("run.failed", {
          code: FAILURE_CODES.internal,
          message: "Analysis failed. Please try again.",
          retryable: true,
        })
      }
    },
  })
  return createEventStreamResponse(stream)
}
