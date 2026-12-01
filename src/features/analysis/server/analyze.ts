import "server-only"
import type { Send } from "@/lib/sse/server"
import { REFERENCE_NOTES } from "../data/sample"
import { ANALYSIS_STEPS, type Priority, type RunEvent } from "../types"

const STEP_DELAY_MS = 1200

const MOCK_PRIORITIES: Record<string, string> = {
  jobs: "Launch small apprenticeship pilots that connect young people with local employers.",
  transport: "Maintain existing rural routes to reduce seasonal market closures.",
  flooding: "Fund drainage maintenance and a simple early-warning system for floods.",
}

/** Mocked analysis: reports both steps, then proposes one priority per reference note. */
export async function runAnalysis(
  briefing: string,
  { send, signal }: { send: Send<RunEvent>; signal: AbortSignal },
) {
  const [analyze, references] = ANALYSIS_STEPS

  send("step.started", analyze)
  await sleep(STEP_DELAY_MS, signal)
  send("step.completed", { stepId: analyze.stepId, summary: `Read ${countWords(briefing)} words.` })

  send("step.started", references)
  await sleep(STEP_DELAY_MS, signal)
  send("step.completed", {
    stepId: references.stepId,
    summary: `Checked ${REFERENCE_NOTES.length} reference notes.`,
  })

  const priorities: Priority[] = REFERENCE_NOTES.map((note) => ({
    id: note.id,
    text: MOCK_PRIORITIES[note.id],
  }))
  send("priorities.proposed", { priorities })
  send("run.completed", {})
}

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const timer = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => (clearTimeout(timer), reject(signal.reason)), {
      once: true,
    })
  })
}
