import { z } from "zod"
import { PrioritySchema } from "./events"

/** Shared by server validation and the UI (character counts, disabled buttons). */
export const LIMITS = {
  runIdMax: 128,
  briefingMin: 20,
  briefingMax: 5_000,
  prioritiesMin: 1,
  prioritiesMax: 10,
  messagesMax: 20,
  messageContentMax: 4_000,
} as const

export const RunIdSchema = z.string().trim().min(1).max(LIMITS.runIdMax)

export const BriefingSchema = z
  .string()
  .trim()
  .min(LIMITS.briefingMin, `must be at least ${LIMITS.briefingMin} characters.`)
  .max(LIMITS.briefingMax, `must be at most ${LIMITS.briefingMax} characters.`)

export const ChatRoleSchema = z.enum(["user", "assistant"])
export type ChatRole = z.infer<typeof ChatRoleSchema>

export const ChatMessageSchema = z.object({
  role: ChatRoleSchema,
  content: z.string().trim().min(1).max(LIMITS.messageContentMax),
})
export type ChatMessage = z.infer<typeof ChatMessageSchema>

export const AnalyzeRequestSchema = z.object({
  runId: RunIdSchema,
  briefing: BriefingSchema,
})
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>

export const GenerateRequestSchema = z.object({
  runId: RunIdSchema,
  briefing: BriefingSchema,
  priorities: z
    .array(PrioritySchema)
    .min(LIMITS.prioritiesMin, "Approve at least one priority.")
    .max(LIMITS.prioritiesMax)
    .refine((items) => new Set(items.map((p) => p.id)).size === items.length, {
      message: "Priority ids must be unique.",
    }),
  messages: z
    .array(ChatMessageSchema)
    .min(1)
    .max(LIMITS.messagesMax)
    .refine((items) => items.at(-1)?.role === "user", {
      message: "The last message must be the user's instruction.",
    }),
})
export type GenerateRequest = z.infer<typeof GenerateRequestSchema>

export type RequestValidation<T> =
  | { ok: true; data: T }
  | { ok: false; message: string }

export function validateRequest<T>(schema: z.ZodType<T>, body: unknown): RequestValidation<T> {
  const result = schema.safeParse(body)
  if (result.success) return { ok: true, data: result.data }
  const issue = result.error.issues[0]
  const path = issue?.path.join(".")
  return { ok: false, message: path ? `${path}: ${issue.message}` : (issue?.message ?? "Invalid request.") }
}
