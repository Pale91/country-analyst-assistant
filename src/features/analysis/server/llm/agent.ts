import "server-only"
import { env } from "@/lib/env"
import type { ChatMessage, Priority } from "../../types"
import { mastra } from "./mastra"
import { buildInstructions } from "./prompt"

type StreamRecommendationsInput = {
  briefing: string
  priorities: Priority[]
  messages: ChatMessage[]
  signal: AbortSignal
}

/** Yields the model's text as it arrives. Throws if the provider fails. */
export async function* streamRecommendations({
  briefing,
  priorities,
  messages,
  signal,
}: StreamRecommendationsInput) {
  const output = await mastra.getAgent("recommendationsAgent").stream(messages, {
    instructions: buildInstructions(briefing, priorities),
    abortSignal: signal,
    modelSettings: {
      timeout: {
        firstChunkMs: env.LLM_FIRST_CHUNK_TIMEOUT_MS,
        totalMs: env.LLM_TOTAL_TIMEOUT_MS,
      },
    },
  })

  for await (const text of output.textStream) yield text
  // Provider errors end `textStream` normally and are only reported here.
  if (output.error) throw output.error
}
