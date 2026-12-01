import { useEffect, useReducer, useRef } from "react"
import { type RunResult, streamRun } from "../services/stream-run"
import { analysisReducer, initialAnalysisState } from "../state/analyze-run-reducer"
import type { AnalyzeRequest } from "../types"

export function useAnalysisRun() {
  const [state, dispatch] = useReducer(analysisReducer, initialAnalysisState)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  /** Resolves with how the run ended, or null when a newer run replaced it. */
  async function start(briefing: string): Promise<RunResult | null> {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    const runId = crypto.randomUUID()
    dispatch({ type: "started", runId, briefing })
    const result = await streamRun<AnalyzeRequest>(
      "/api/analyze",
      { runId, briefing },
      { signal: controller.signal, onEvent: (event) => dispatch({ type: "event", event }) },
    )
    dispatch({ type: "finished", runId, result })
    if (controllerRef.current !== controller) return null
    controllerRef.current = null
    return result
  }

  const stop = () => controllerRef.current?.abort()

  return { state, start, stop }
}
