import { describe, expect, it } from "vitest"
import {
  type AnalysisFlowAction,
  type AnalysisFlowState,
  analysisFlowReducer,
  getAvailableSteps,
  initialAnalysisFlowState,
} from "./analysis-flow-reducer"

const run = (state: AnalysisFlowState, ...actions: AnalysisFlowAction[]) =>
  actions.reduce(analysisFlowReducer, state)

const jobs = { id: "jobs", text: "Apprenticeships" }
const roads = { id: "roads", text: "Maintain routes" }
const note = { stepId: "analyze", label: "Analyzing briefing", summary: "3 themes" }

const withResult = run(
  initialAnalysisFlowState,
  { type: "briefingSubmitted", briefing: "Solana briefing" },
  { type: "analyzed", notes: [note], proposed: [jobs, roads] },
  { type: "prioritiesSubmitted", priorities: [jobs] },
  { type: "resultSettled", turns: [{ id: "t1", role: "assistant", content: "Answer" }] },
)

describe("analysisFlowReducer", () => {
  it("resets every later step when the briefing is resubmitted", () => {
    const state = run(withResult, { type: "briefingSubmitted", briefing: "New briefing" })

    expect(state).toEqual({ ...initialAnalysisFlowState, briefing: "New briefing" })
    expect(getAvailableSteps(state)).toEqual(["briefing"])
  })

  it("resets the approved priorities and result when a new analysis lands", () => {
    const state = run(withResult, { type: "analyzed", notes: [], proposed: [roads] })

    expect(state.briefing).toBe("Solana briefing")
    expect(state.priorities).toEqual([])
    expect(state.result).toEqual([])
    expect(getAvailableSteps(state)).toEqual(["briefing", "priorities"])
  })

  it("clears the result but keeps the analysis when priorities are resubmitted", () => {
    const state = run(withResult, { type: "prioritiesSubmitted", priorities: [roads] })

    expect(state.proposed).toEqual([jobs, roads])
    expect(state.priorities).toEqual([roads])
    expect(state.result).toEqual([])
    expect(getAvailableSteps(state)).toEqual(["briefing", "priorities", "results"])
  })

  it("only opens a step once the one before it was submitted", () => {
    const submitted = run(initialAnalysisFlowState, {
      type: "briefingSubmitted",
      briefing: "Solana briefing",
    })
    expect(getAvailableSteps(submitted)).toEqual(["briefing"])
    expect(getAvailableSteps(withResult)).toEqual(["briefing", "priorities", "results"])
  })
})
