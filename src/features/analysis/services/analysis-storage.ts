import { z } from "zod"
import type { AnalysisFlowState, FlowStep } from "../state/analysis-flow-reducer"
import { ChatMessageSchema, PrioritySchema } from "../types"

const STORAGE_KEY = "analysis:v1"

const SavedAnalysisSchema = z.object({
  step: z.enum(["briefing", "priorities", "results"]),
  state: z.object({
    briefing: z.string(),
    notes: z.array(z.object({ stepId: z.string(), label: z.string(), summary: z.string() })),
    proposed: z.array(PrioritySchema),
    priorities: z.array(PrioritySchema),
    result: z.array(
      z.intersection(
        ChatMessageSchema,
        z.object({ id: z.string(), stopped: z.boolean().optional() }),
      ),
    ),
  }),
})

export type SavedAnalysis = { state: AnalysisFlowState; step: FlowStep }

/** Storage can be unavailable (private mode, full quota) or hold old data; both start fresh. */
export function loadAnalysis(): SavedAnalysis | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = SavedAnalysisSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function saveAnalysis(analysis: SavedAnalysis) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(analysis))
  } catch {
    // Not saving only costs the restore on refresh.
  }
}

export function clearAnalysis() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing stored that can be read either.
  }
}
