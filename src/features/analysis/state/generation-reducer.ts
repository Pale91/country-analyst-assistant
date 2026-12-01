import type { RunResult } from "../services/stream-run"
import { type ChatMessage, type EventPayload, LIMITS, type RunEvent } from "../types"

export type ChatTurn = ChatMessage & {
  id: string
  /** An answer the user stopped part-way: shown, but never sent back to the model. */
  stopped?: boolean
}

export type GenerationStatus =
  "idle" | "running" | "completed" | "stopped" | "interrupted" | "failed"

export type GenerationState = {
  runId: string | null
  status: GenerationStatus
  turns: ChatTurn[]
  /** The answer streaming in right now. */
  draft: string
  error: EventPayload<"run.failed"> | null
}

export type GenerationAction =
  | { type: "started"; runId: string; prompt: string }
  | { type: "followedUp"; runId: string; question: string }
  | { type: "retried"; runId: string }
  | { type: "event"; event: RunEvent }
  | { type: "finished"; runId: string; result: RunResult }

/** Turns settled by an earlier mount start out as a completed conversation. */
export const createGenerationState = (turns: ChatTurn[]): GenerationState => ({
  runId: null,
  status: turns.length > 0 ? "completed" : "idle",
  turns,
  draft: "",
  error: null,
})

export const initialGenerationState = createGenerationState([])

const running = (state: GenerationState, runId: string, turns: ChatTurn[]): GenerationState => ({
  ...state,
  runId,
  status: "running",
  turns,
  draft: "",
  error: null,
})

const userTurn = (runId: string, content: string): ChatTurn => ({
  id: `${runId}-user`,
  role: "user",
  content,
})

export function generationReducer(
  state: GenerationState,
  action: GenerationAction,
): GenerationState {
  switch (action.type) {
    case "started": {
      const { runId, prompt } = action
      return running(initialGenerationState, runId, [userTurn(runId, prompt)])
    }

    case "followedUp":
      return running(state, action.runId, [...state.turns, userTurn(action.runId, action.question)])

    case "retried":
      return running(state, action.runId, turnsToRetry(state.turns))

    case "event": {
      const { event } = action
      // Late events from a stopped or replaced run must not touch the current one.
      if (event.runId !== state.runId || state.status !== "running") return state
      if (event.type !== "response.delta") return state
      return { ...state, draft: state.draft + event.payload.text }
    }

    case "finished": {
      if (action.runId !== state.runId || state.status !== "running") return state
      const { result } = action
      const turns = settleTurns(state.turns, action.runId, state.draft, result)
      switch (result.status) {
        case "completed":
          return { ...state, status: "completed", turns: turns ?? state.turns, draft: "" }
        case "aborted":
          return { ...state, status: "stopped", turns: turns ?? state.turns, draft: "" }
        case "failed": {
          const { code, message, retryable } = result
          return { ...state, status: "failed", draft: "", error: { code, message, retryable } }
        }
        case "interrupted":
          return { ...state, status: "interrupted", draft: "" }
      }
    }
  }
}

/**
 * The conversation a finished run leaves behind: its answer appended, marked when the user stopped it.
 * Null when nothing settles: a failed or interrupted run keeps the question for a retry.
 */
export function settleTurns(
  turns: ChatTurn[],
  runId: string,
  answer: string,
  result: RunResult,
): ChatTurn[] | null {
  if (result.status !== "completed" && result.status !== "aborted") return null
  if (!answer) return turns
  const stopped = result.status === "aborted" || undefined
  return [...turns, { id: `${runId}-assistant`, role: "assistant", content: answer, stopped }]
}

/** Retrying a stopped answer replaces it; a failed one left no answer behind. */
export function turnsToRetry(turns: ChatTurn[]): ChatTurn[] {
  return turns.at(-1)?.stopped ? turns.slice(0, -1) : turns
}

/** The history sent to the model: stopped answers left out, capped to what the API accepts. */
export function toMessages(turns: ChatTurn[]): ChatMessage[] {
  return turns
    .filter((turn) => !turn.stopped)
    .map(({ role, content }): ChatMessage =>
      role === "user"
        ? { role, content: content.slice(0, LIMITS.messageContentMax) }
        : { role, content: content.slice(0, LIMITS.answerContentMax) },
    )
    .slice(-LIMITS.messagesMax)
}
