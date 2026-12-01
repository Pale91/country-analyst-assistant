import { describe, expect, it } from "vitest"
import type { RunEvent } from "../types"
import {
  type GenerationAction,
  type GenerationState,
  generationReducer,
  initialGenerationState,
  toMessages,
} from "./generation-reducer"

const delta = (runId: string, seq: number, text: string): GenerationAction => ({
  type: "event",
  event: { runId, seq, type: "response.delta", payload: { text } } satisfies RunEvent,
})

const run = (state: GenerationState, ...actions: GenerationAction[]) =>
  actions.reduce(generationReducer, state)

const started = run(initialGenerationState, {
  type: "started",
  runId: "r1",
  briefing: "Solana briefing",
  priorities: [{ id: "jobs", text: "Jobs" }],
  prompt: "Generate recommendations",
})

describe("generationReducer", () => {
  it("ignores deltas that arrive after the user stopped", () => {
    const state = run(
      started,
      delta("r1", 1, "Partial"),
      { type: "finished", runId: "r1", result: { status: "aborted" } },
      delta("r1", 2, " late"),
    )

    expect(state.status).toBe("stopped")
    expect(state.turns.at(-1)).toMatchObject({
      role: "assistant",
      content: "Partial",
      stopped: true,
    })
    expect(state.draft).toBe("")
  })

  it("ignores events from a previous run", () => {
    const state = run(
      started,
      { type: "retried", runId: "r2" },
      delta("r1", 1, "stale"),
      delta("r2", 1, "fresh"),
    )
    expect(state.draft).toBe("fresh")
  })

  it("drops the partial answer of a failed run, so retry resends the same question", () => {
    const failed = run(started, delta("r1", 1, "Half"), {
      type: "finished",
      runId: "r1",
      result: { status: "failed", code: "rate_limited", message: "Busy", retryable: true },
    })
    expect(failed.turns.map((turn) => turn.role)).toEqual(["user"])
    expect(failed.error?.retryable).toBe(true)

    const retried = run(failed, { type: "retried", runId: "r2" })
    expect(retried).toMatchObject({ status: "running", error: null, draft: "" })
    expect(toMessages(retried.turns)).toEqual([
      { role: "user", content: "Generate recommendations" },
    ])
  })

  it("replaces a stopped answer when retrying", () => {
    const stopped = run(started, delta("r1", 1, "Partial"), {
      type: "finished",
      runId: "r1",
      result: { status: "aborted" },
    })
    const retried = run(stopped, { type: "retried", runId: "r2" })
    expect(retried.turns.map((turn) => turn.role)).toEqual(["user"])
  })

  it("leaves stopped answers out of the follow-up history", () => {
    const state = run(
      started,
      delta("r1", 1, "Full answer"),
      { type: "finished", runId: "r1", result: { status: "completed" } },
      { type: "followedUp", runId: "r2", question: "More on jobs?" },
      delta("r2", 1, "Cut"),
      { type: "finished", runId: "r2", result: { status: "aborted" } },
      { type: "followedUp", runId: "r3", question: "And transport?" },
    )

    expect(toMessages(state.turns)).toEqual([
      { role: "user", content: "Generate recommendations" },
      { role: "assistant", content: "Full answer" },
      { role: "user", content: "More on jobs?" },
      { role: "user", content: "And transport?" },
    ])
  })
})
