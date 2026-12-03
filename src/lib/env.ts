import "server-only"
import { z } from "zod"

const required = z.string().trim().min(1, "is required")

const EnvSchema = z
  .object({
    MODEL: required.regex(
      /^[\w.-]+\/.+$/,
      "must be a Mastra model id such as openrouter/<vendor>/<model>",
    ),
    OPENROUTER_API_KEY: z.string().optional(),
    AZURE_RESOURCE_NAME: z.string().optional(),
    AZURE_API_KEY: z.string().optional(),
    LLM_FIRST_CHUNK_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
    LLM_TOTAL_TIMEOUT_MS: z.coerce.number().int().positive().default(300_000),
  })
  .superRefine((env, ctx) => {
    const needs = (key: keyof typeof env) => {
      if (!env[key])
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `is required when MODEL is ${env.MODEL}`,
        })
    }
    if (env.MODEL.startsWith("openrouter/")) needs("OPENROUTER_API_KEY")
    if (env.MODEL.startsWith("azure-openai/")) {
      needs("AZURE_RESOURCE_NAME")
      needs("AZURE_API_KEY")
    }
  })

function parseEnv() {
  const result = EnvSchema.safeParse(process.env)
  if (result.success) return result.data
  const problems = result.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
  throw new Error(`Invalid environment variables:\n${problems.join("\n")}`)
}

export const env = parseEnv()
