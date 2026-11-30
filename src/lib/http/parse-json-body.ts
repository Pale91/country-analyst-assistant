import type { z } from "zod"

export type ValidationIssue = { path: string; message: string }

export type ParsedBody<T> = { ok: true; data: T } | { ok: false; response: Response }

/** Reads and validates a JSON body; on failure returns the 400 response to send back. */
export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<ParsedBody<T>> {
  const body = await request.json().catch(() => undefined)
  const result = schema.safeParse(body)
  if (result.success) return { ok: true, data: result.data }

  const issues: ValidationIssue[] = result.error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }))
  // `message` is kept because the client surfaces it; `issues` carries the per-field detail.
  return { ok: false, response: Response.json({ message: "Invalid request.", issues }, { status: 400 }) }
}
