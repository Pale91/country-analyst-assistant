import { useEffect, useReducer, useRef } from "react"
import { streamRun } from "../services/stream-run"
import { analysisReducer, initialAnalysisState } from "../state/analysis-reducer"
import type { AnalyzeRequest } from "../types"

export function useAnalysisRun() {
  const [state, dispatch] = useReducer(analysisReducer, initialAnalysisState)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  async function start(briefing: string) {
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
    if (controllerRef.current === controller) controllerRef.current = null
  }

  const stop = () => controllerRef.current?.abort()

  const retry = () => start(state.briefing)

  function reset() {
    controllerRef.current?.abort()
    dispatch({ type: "reset" })
  }

  return { state, start, stop, retry, reset }
}
