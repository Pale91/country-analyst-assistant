import { z } from "zod"

const LABEL_MAX = 200
const SUMMARY_MAX = 1_000
const PRIORITY_TEXT_MAX = 280

export const PrioritySchema = z.object({
  id: z.string().trim().min(1).max(64),
  text: z.string().trim().min(1).max(PRIORITY_TEXT_MAX),
})
export type Priority = z.infer<typeof PrioritySchema>

export const StepStartedPayloadSchema = z.object({
  stepId: z.string().min(1),
  label: z.string().min(1).max(LABEL_MAX),
})

export const StepCompletedPayloadSchema = z.object({
  stepId: z.string().min(1),
  summary: z.string().max(SUMMARY_MAX),
})

export const PrioritiesProposedPayloadSchema = z.object({
  priorities: z.array(PrioritySchema),
})

export const ResponseDeltaPayloadSchema = z.object({
  text: z.string(),
})

export const RunCompletedPayloadSchema = z.object({})

export const RunFailedPayloadSchema = z.object({
  code: z.string().min(1),
  message: z.string(),
  retryable: z.boolean(),
})

const envelope = {
  runId: z.string().min(1),
  seq: z.number().int().positive(),
}

export const RunEventSchema = z.discriminatedUnion("type", [
  z.object({ ...envelope, type: z.literal("step.started"), payload: StepStartedPayloadSchema }),
  z.object({ ...envelope, type: z.literal("step.completed"), payload: StepCompletedPayloadSchema }),
  z.object({ ...envelope, type: z.literal("priorities.proposed"), payload: PrioritiesProposedPayloadSchema }),
  z.object({ ...envelope, type: z.literal("response.delta"), payload: ResponseDeltaPayloadSchema }),
  z.object({ ...envelope, type: z.literal("run.completed"), payload: RunCompletedPayloadSchema }),
  z.object({ ...envelope, type: z.literal("run.failed"), payload: RunFailedPayloadSchema }),
])

export type RunEvent = z.infer<typeof RunEventSchema>
export type RunEventType = RunEvent["type"]
export type RunEventOf<T extends RunEventType> = Extract<RunEvent, { type: T }>
export type EventPayload<T extends RunEventType> = RunEventOf<T>["payload"]

export const TERMINAL_EVENT_TYPES = ["run.completed", "run.failed"] as const
export type TerminalEventType = (typeof TERMINAL_EVENT_TYPES)[number]
export type TerminalEvent = RunEventOf<TerminalEventType>

export function isTerminalEvent(event: RunEvent): event is TerminalEvent {
  return (TERMINAL_EVENT_TYPES as readonly string[]).includes(event.type)
}

export const ANALYSIS_STEPS = [
  { stepId: "analyze", label: "Analyzing briefing" },
  { stepId: "references", label: "Checking reference notes" },
] as const
export type AnalysisStepId = (typeof ANALYSIS_STEPS)[number]["stepId"]

/** Codes this server emits. The wire format allows any string, so clients must handle unknown ones. */
export const FAILURE_CODES = {
  invalidRequest: "invalid_request",
  rateLimited: "rate_limited",
  providerUnavailable: "provider_unavailable",
  providerError: "provider_error",
  emptyResponse: "empty_response",
  timeout: "timeout",
  internal: "internal_error",
} as const
export type FailureCode = (typeof FAILURE_CODES)[keyof typeof FAILURE_CODES]

export const EVENT_STREAM_CONTENT_TYPE = "text/event-stream; charset=utf-8"
