import { classifyProviderError } from "@mastra/core/error"
import { type EventPayload, FAILURE_CODES } from "../../types"

type Failure = EventPayload<"run.failed">

const failure = (code: Failure["code"], message: string, retryable: boolean): Failure => ({
  code,
  message,
  retryable,
})

/** Maps any provider or runtime error to a failure that is safe to show users. */
export function toFailure(error: unknown): Failure {
  switch (classifyProviderError(unwrapRetry(error))) {
    case "timeout":
      return failure(
        FAILURE_CODES.timeout,
        "The model took too long to respond. Please try again.",
        true,
      )
    case "rate_limited":
      return failure(
        FAILURE_CODES.rateLimited,
        "The model is busy right now. Please wait a moment and try again.",
        true,
      )
    case "unavailable":
      return failure(
        FAILURE_CODES.providerUnavailable,
        "The model provider is unavailable. Please try again.",
        true,
      )
    case "unknown":
      return failure(
        FAILURE_CODES.internal,
        "Something went wrong while generating. Please try again.",
        true,
      )
    default:
      return failure(FAILURE_CODES.providerError, "The model provider rejected the request.", false)
  }
}

// The classifier does not follow the AI SDK's RetryError, which keeps the real failure in `lastError`.
function unwrapRetry(error: unknown) {
  const lastError = (error as { lastError?: unknown } | null)?.lastError
  return lastError ?? error
}
