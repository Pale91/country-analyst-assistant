import { useEffect, useReducer, useRef } from "react"
import { streamRun } from "../services/stream-run"
import {
  type ChatTurn,
  generationReducer,
  initialGenerationState,
  toMessages,
  turnsToRetry,
} from "../state/generation-reducer"
import type { GenerateRequest, Priority } from "../types"

export const GENERATE_PROMPT = "Generate practical recommendations for the approved priorities."

export function useGenerationRun() {
  const [state, dispatch] = useReducer(generationReducer, initialGenerationState)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  // `turns` is passed in because the reducer's update is not visible in this render yet.
  async function run(runId: string, briefing: string, priorities: Priority[], turns: ChatTurn[]) {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    const result = await streamRun<GenerateRequest>(
      "/api/generate",
      { runId, briefing, priorities, messages: toMessages(turns) },
      { signal: controller.signal, onEvent: (event) => dispatch({ type: "event", event }) },
    )
    dispatch({ type: "finished", runId, result })
    if (controllerRef.current === controller) controllerRef.current = null
  }

  function generate(briefing: string, priorities: Priority[]) {
    const runId = crypto.randomUUID()
    dispatch({ type: "started", runId, briefing, priorities, prompt: GENERATE_PROMPT })
    return run(runId, briefing, priorities, [{ id: runId, role: "user", content: GENERATE_PROMPT }])
  }

  function followUp(question: string) {
    const runId = crypto.randomUUID()
    dispatch({ type: "followedUp", runId, question })
    return run(runId, state.briefing, state.priorities, [
      ...state.turns,
      { id: runId, role: "user", content: question },
    ])
  }

  function retry() {
    const runId = crypto.randomUUID()
    dispatch({ type: "retried", runId })
    return run(runId, state.briefing, state.priorities, turnsToRetry(state.turns))
  }

  const stop = () => controllerRef.current?.abort()

  function reset() {
    controllerRef.current?.abort()
    dispatch({ type: "reset" })
  }

  return { state, generate, followUp, retry, stop, reset }
}
