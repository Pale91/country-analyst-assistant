import { type EventPayload, FAILURE_CODES } from "../../types"

type Failure = EventPayload<"run.failed">

const failure = (code: Failure["code"], message: string, retryable: boolean): Failure => ({
  code,
  message,
  retryable,
})

/** Maps any provider or runtime error to a failure that is safe to show users. */
export function toFailure(error: unknown, { timedOut = false } = {}): Failure {
  if (timedOut)
    return failure(
      FAILURE_CODES.timeout,
      "The model took too long to respond. Please try again.",
      true,
    )

  const status = findStatus(error)
  if (status === 429)
    return failure(
      FAILURE_CODES.rateLimited,
      "The model is busy right now. Please wait a moment and try again.",
      true,
    )
  if (status !== undefined && status >= 500)
    return failure(
      FAILURE_CODES.providerUnavailable,
      "The model provider is unavailable. Please try again.",
      true,
    )
  if (status !== undefined && status >= 400)
    return failure(FAILURE_CODES.providerError, "The model provider rejected the request.", false)
  return failure(
    FAILURE_CODES.internal,
    "Something went wrong while generating. Please try again.",
    true,
  )
}

// The AI SDK wraps provider errors (retries, causes), so look through the chain for an HTTP status.
function findStatus(error: unknown, depth = 0): number | undefined {
  if (!error || typeof error !== "object" || depth > 5) return undefined
  const { statusCode, status, lastError, cause } = error as Record<string, unknown>
  if (typeof statusCode === "number") return statusCode
  if (typeof status === "number") return status
  return findStatus(lastError, depth + 1) ?? findStatus(cause, depth + 1)
}
