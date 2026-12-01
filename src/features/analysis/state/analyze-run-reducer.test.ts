import { describe, expect, it } from "vitest"
import type { RunEvent } from "../types"
import {
  type AnalysisAction,
  type AnalysisState,
  analysisReducer,
  initialAnalysisState,
} from "./analyze-run-reducer"

const run = (state: AnalysisState, ...actions: AnalysisAction[]) =>
  actions.reduce(analysisReducer, state)

const event = (e: RunEvent): AnalysisAction => ({ type: "event", event: e })

const stepStarted = (runId: string, seq: number, stepId: string, label = stepId) =>
  event({ runId, seq, type: "step.started", payload: { stepId, label } })

const stepCompleted = (runId: string, seq: number, stepId: string, summary = "") =>
  event({ runId, seq, type: "step.completed", payload: { stepId, summary } })

const prioritiesProposed = (runId: string, seq: number, texts: string[]) =>
  event({
    runId,
    seq,
    type: "priorities.proposed",
    payload: { priorities: texts.map((text, i) => ({ id: `p${i + 1}`, text })) },
  })

const started = run(initialAnalysisState, {
  type: "started",
  runId: "r1",
  briefing: "Country X briefing",
})

const statuses = (state: AnalysisState) =>
  Object.fromEntries(state.steps.map((step) => [step.stepId, step.status]))

describe("analysisReducer", () => {
  describe("started", () => {
    it("begins a running run with all known steps pending", () => {
      expect(started).toMatchObject({
        runId: "r1",
        briefing: "Country X briefing",
        status: "running",
      })
      expect(statuses(started)).toEqual({ analyze: "pending", references: "pending" })
    })

    it("clears progress, priorities and errors from a previous run", () => {
      const failed = run(
        started,
        stepStarted("r1", 1, "analyze"),
        prioritiesProposed("r1", 2, ["Old"]),
        {
          type: "finished",
          runId: "r1",
          result: { status: "failed", code: "timeout", message: "Slow", retryable: true },
        },
      )

      const restarted = run(failed, { type: "started", runId: "r2", briefing: "New briefing" })

      expect(restarted).toMatchObject({
        runId: "r2",
        briefing: "New briefing",
        status: "running",
        priorities: [],
        error: null,
      })
      expect(statuses(restarted)).toEqual({ analyze: "pending", references: "pending" })
    })
  })

  describe("events", () => {
    it("tracks steps through running and done, keeping the summary", () => {
      const state = run(
        started,
        stepStarted("r1", 1, "analyze", "Reading the briefing"),
        stepCompleted("r1", 2, "analyze", "Found 3 themes"),
        stepStarted("r1", 3, "references"),
      )

      expect(state.steps).toEqual([
        {
          stepId: "analyze",
          label: "Reading the briefing",
          status: "done",
          summary: "Found 3 themes",
        },
        { stepId: "references", label: "references", status: "running" },
      ])
    })

    it("appends steps the server announces that the client did not know about", () => {
      const state = run(started, stepStarted("r1", 1, "extra", "Extra step"))

      expect(state.steps.at(-1)).toEqual({
        stepId: "extra",
        label: "Extra step",
        status: "running",
      })
      expect(state.steps).toHaveLength(3)
    })

    it("ignores completion of an unknown step", () => {
      const state = run(started, stepCompleted("r1", 1, "ghost"))
      expect(state.steps).toEqual(started.steps)
    })

    it("replaces priorities with the latest proposal", () => {
      const state = run(
        started,
        prioritiesProposed("r1", 1, ["First"]),
        prioritiesProposed("r1", 2, ["Second", "Third"]),
      )
      expect(state.priorities.map((p) => p.text)).toEqual(["Second", "Third"])
    })

    it("ignores event types it does not handle", () => {
      const state = run(
        started,
        event({ runId: "r1", seq: 1, type: "response.delta", payload: { text: "hi" } }),
      )
      expect(state).toBe(started)
    })

    it("ignores events from another run", () => {
      const state = run(started, stepStarted("other", 1, "analyze"))
      expect(state).toBe(started)
    })

    it("ignores events before any run has started", () => {
      const state = run(initialAnalysisState, stepStarted("r1", 1, "analyze"))
      expect(state).toBe(initialAnalysisState)
    })

    it("ignores events that arrive after the run stopped", () => {
      const stopped = run(started, stepStarted("r1", 1, "analyze"), {
        type: "finished",
        runId: "r1",
        result: { status: "aborted" },
      })

      const state = run(
        stopped,
        stepCompleted("r1", 2, "analyze"),
        prioritiesProposed("r1", 3, ["Late"]),
      )

      expect(state).toBe(stopped)
    })

    it("ignores late events from a replaced run", () => {
      const state = run(
        started,
        { type: "started", runId: "r2", briefing: "Again" },
        stepStarted("r1", 1, "analyze"),
        stepStarted("r2", 1, "references"),
      )
      expect(statuses(state)).toEqual({ analyze: "pending", references: "running" })
    })
  })

  describe("finished", () => {
    const inProgress = run(
      started,
      stepStarted("r1", 1, "analyze"),
      stepCompleted("r1", 2, "analyze", "Done"),
      stepStarted("r1", 3, "references"),
    )

    it("marks the run completed and keeps step state as is", () => {
      const state = run(inProgress, {
        type: "finished",
        runId: "r1",
        result: { status: "completed" },
      })
      expect(state.status).toBe("completed")
      expect(state.steps).toBe(inProgress.steps)
    })

    it("records the error and resets running steps to pending on failure", () => {
      const state = run(inProgress, {
        type: "finished",
        runId: "r1",
        result: { status: "failed", code: "rate_limited", message: "Busy", retryable: true },
      })

      expect(state.status).toBe("failed")
      expect(state.error).toEqual({ code: "rate_limited", message: "Busy", retryable: true })
      expect(statuses(state)).toEqual({ analyze: "done", references: "pending" })
    })

    it("maps an aborted run to stopped", () => {
      const state = run(inProgress, {
        type: "finished",
        runId: "r1",
        result: { status: "aborted" },
      })

      expect(state.status).toBe("stopped")
      expect(state.error).toBeNull()
      expect(statuses(state)).toEqual({ analyze: "done", references: "pending" })
    })

    it("maps an interrupted stream to interrupted", () => {
      const state = run(inProgress, {
        type: "finished",
        runId: "r1",
        result: { status: "interrupted" },
      })

      expect(state.status).toBe("interrupted")
      expect(statuses(state)).toEqual({ analyze: "done", references: "pending" })
    })

    it("keeps priorities proposed before the run ended", () => {
      const state = run(inProgress, prioritiesProposed("r1", 4, ["Keep me"]), {
        type: "finished",
        runId: "r1",
        result: { status: "interrupted" },
      })
      expect(state.priorities.map((p) => p.text)).toEqual(["Keep me"])
    })

    it("ignores a result for another run", () => {
      const state = run(inProgress, {
        type: "finished",
        runId: "r0",
        result: { status: "completed" },
      })
      expect(state).toBe(inProgress)
    })

    it("ignores a second result once the run has ended", () => {
      const stopped = run(inProgress, {
        type: "finished",
        runId: "r1",
        result: { status: "aborted" },
      })
      const state = run(stopped, { type: "finished", runId: "r1", result: { status: "completed" } })
      expect(state).toBe(stopped)
    })
  })

  describe("reset", () => {
    it("returns to idle but keeps the briefing for editing", () => {
      const state = run(
        started,
        stepStarted("r1", 1, "analyze"),
        prioritiesProposed("r1", 2, ["A"]),
        { type: "reset" },
      )

      expect(state).toEqual({ ...initialAnalysisState, briefing: "Country X briefing" })
    })

    it("ignores events from the run that was reset", () => {
      const state = run(started, { type: "reset" }, stepStarted("r1", 1, "analyze"))
      expect(state.status).toBe("idle")
      expect(statuses(state)).toEqual({ analyze: "pending", references: "pending" })
    })
  })
})
