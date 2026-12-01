import type { RunResult } from "../services/stream-run"
import { ANALYSIS_STEPS, type EventPayload, type Priority, type RunEvent } from "../types"

export type StepStatus = "pending" | "running" | "done"

export type AnalysisStep = {
  stepId: string
  label: string
  status: StepStatus
  summary?: string
}

export type AnalysisStatus = "idle" | "running" | "completed" | "stopped" | "interrupted" | "failed"

export type AnalysisState = {
  runId: string | null
  briefing: string
  status: AnalysisStatus
  steps: AnalysisStep[]
  priorities: Priority[]
  error: EventPayload<"run.failed"> | null
}

export type AnalysisAction =
  | { type: "started"; runId: string; briefing: string }
  | { type: "event"; event: RunEvent }
  | { type: "finished"; runId: string; result: RunResult }
  | { type: "reset" }

const initialSteps = (): AnalysisStep[] =>
  ANALYSIS_STEPS.map((step) => ({ ...step, status: "pending" }))

export const initialAnalysisState: AnalysisState = {
  runId: null,
  briefing: "",
  status: "idle",
  steps: initialSteps(),
  priorities: [],
  error: null,
}

export function analysisReducer(state: AnalysisState, action: AnalysisAction): AnalysisState {
  switch (action.type) {
    case "started":
      return {
        ...initialAnalysisState,
        runId: action.runId,
        briefing: action.briefing,
        status: "running",
      }

    case "event": {
      // Late events from a stopped or replaced run must not touch the current one.
      if (action.event.runId !== state.runId || state.status !== "running") return state
      return applyEvent(state, action.event)
    }

    case "finished": {
      if (action.runId !== state.runId || state.status !== "running") return state
      const { result } = action
      if (result.status === "completed") return { ...state, status: "completed" }

      const steps = state.steps.map((step) =>
        step.status === "running" ? { ...step, status: "pending" as const } : step,
      )
      if (result.status === "failed") {
        const { code, message, retryable } = result
        return { ...state, steps, status: "failed", error: { code, message, retryable } }
      }
      return { ...state, steps, status: result.status === "aborted" ? "stopped" : "interrupted" }
    }

    case "reset":
      return { ...initialAnalysisState, briefing: state.briefing }
  }
}

function applyEvent(state: AnalysisState, event: RunEvent): AnalysisState {
  switch (event.type) {
    case "step.started": {
      const { stepId, label } = event.payload
      const exists = state.steps.some((step) => step.stepId === stepId)
      const steps = exists
        ? state.steps.map((step) =>
            step.stepId === stepId ? { ...step, label, status: "running" as const } : step,
          )
        : [...state.steps, { stepId, label, status: "running" as const }]
      return { ...state, steps }
    }
    case "step.completed": {
      const { stepId, summary } = event.payload
      const steps = state.steps.map((step) =>
        step.stepId === stepId ? { ...step, status: "done" as const, summary } : step,
      )
      return { ...state, steps }
    }
    case "priorities.proposed":
      return { ...state, priorities: event.payload.priorities }
    default:
      return state
  }
}
