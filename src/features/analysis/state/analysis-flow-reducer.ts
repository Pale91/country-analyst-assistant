import type { Priority } from "../types"
import type { ChatTurn } from "./generation-reducer"

export type AnalysisNote = { stepId: string; label: string; summary: string }

/** Only what the user submitted and what the runs settled on; drafts live in the views. */
export type AnalysisFlowState = {
  briefing: string
  notes: AnalysisNote[]
  proposed: Priority[]
  priorities: Priority[]
  result: ChatTurn[]
}

export type AnalysisFlowAction =
  | { type: "briefingSubmitted"; briefing: string }
  | { type: "analyzed"; notes: AnalysisNote[]; proposed: Priority[] }
  | { type: "prioritiesSubmitted"; priorities: Priority[] }
  | { type: "resultSettled"; turns: ChatTurn[] }

export type FlowStep = "briefing" | "priorities" | "results"

export const initialAnalysisFlowState: AnalysisFlowState = {
  briefing: "",
  notes: [],
  proposed: [],
  priorities: [],
  result: [],
}

// Each step is the input to the ones after it, so submitting one resets everything later.
export function analysisFlowReducer(
  state: AnalysisFlowState,
  action: AnalysisFlowAction,
): AnalysisFlowState {
  switch (action.type) {
    case "briefingSubmitted":
      return { ...initialAnalysisFlowState, briefing: action.briefing }

    case "analyzed":
      return {
        ...initialAnalysisFlowState,
        briefing: state.briefing,
        notes: action.notes,
        proposed: action.proposed,
      }

    case "prioritiesSubmitted":
      return { ...state, priorities: action.priorities, result: [] }

    case "resultSettled":
      return { ...state, result: action.turns }
  }
}

export function getAvailableSteps(state: AnalysisFlowState): FlowStep[] {
  const steps: FlowStep[] = ["briefing"]
  if (state.proposed.length > 0) steps.push("priorities")
  if (state.priorities.length > 0) steps.push("results")
  return steps
}
