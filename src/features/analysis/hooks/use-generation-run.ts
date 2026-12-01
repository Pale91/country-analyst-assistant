import { useEffect, useReducer, useRef } from "react"
import { streamRun } from "../services/stream-run"
import {
  type ChatTurn,
  createGenerationState,
  generationReducer,
  settleTurns,
  toMessages,
  turnsToRetry,
} from "../state/generation-reducer"
import type { GenerateRequest, Priority } from "../types"

export const GENERATE_PROMPT = "Generate practical recommendations for the approved priorities."

type GenerationRunOptions = {
  briefing: string
  priorities: Priority[]
  initialTurns: ChatTurn[]
  onRunningChange: (running: boolean) => void
  /** Called with the whole conversation once an answer completes or is stopped. */
  onSettled: (turns: ChatTurn[]) => void
}

export function useGenerationRun({
  briefing,
  priorities,
  initialTurns,
  onRunningChange,
  onSettled,
}: GenerationRunOptions) {
  const [state, dispatch] = useReducer(generationReducer, initialTurns, createGenerationState)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  // `turns` is passed in because the reducer's update is not visible in this render yet.
  async function run(runId: string, turns: ChatTurn[]) {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    onRunningChange(true)

    let answer = ""
    const result = await streamRun<GenerateRequest>(
      "/api/generate",
      { runId, briefing, priorities, messages: toMessages(turns) },
      {
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === "response.delta") answer += event.payload.text
          dispatch({ type: "event", event })
        },
      },
    )
    dispatch({ type: "finished", runId, result })

    // A newer run replaced this one and reports for itself.
    if (controllerRef.current !== controller) return
    controllerRef.current = null
    onRunningChange(false)
    const settled = settleTurns(turns, runId, answer, result)
    if (settled) onSettled(settled)
  }

  function generate() {
    const runId = crypto.randomUUID()
    dispatch({ type: "started", runId, prompt: GENERATE_PROMPT })
    return run(runId, [{ id: `${runId}-user`, role: "user", content: GENERATE_PROMPT }])
  }

  function followUp(question: string) {
    const runId = crypto.randomUUID()
    dispatch({ type: "followedUp", runId, question })
    return run(runId, [...state.turns, { id: `${runId}-user`, role: "user", content: question }])
  }

  function retry() {
    const runId = crypto.randomUUID()
    dispatch({ type: "retried", runId })
    return run(runId, turnsToRetry(state.turns))
  }

  const stop = () => controllerRef.current?.abort()

  return { state, generate, followUp, retry, stop }
}
