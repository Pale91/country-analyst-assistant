import "server-only"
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
export async function* streamRecommendations({ briefing, priorities, messages, signal }: StreamRecommendationsInput) {
  // Narrow each message so its `role` is a literal, which Mastra's message types require.
  const history = messages.map(({ role, content }) =>
    role === "user" ? { role: "user" as const, content } : { role: "assistant" as const, content },
  )
  const output = await mastra.getAgent("recommendationsAgent").stream(history, {
    instructions: buildInstructions(briefing, priorities),
    abortSignal: signal,
  })

  for await (const text of output.textStream) yield text
  // Provider errors end `textStream` normally and are only reported here.
  if (output.error) throw output.error
}
