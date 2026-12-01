import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react"
import { LiveRegion } from "@/components/live-region"
import { useAnalysisRun } from "../hooks/use-analysis-run"
import type { AnalysisNote } from "../state/analysis-flow-reducer"
import type { AnalysisState, AnalysisStep } from "../state/analyze-run-reducer"
import type { Priority } from "../types"
import { AnalysisProgress } from "./analysis-progress"

// Purely visual: holds the finished steps on screen briefly before handing over to the priorities.
const WRAP_UP_MS = 2000
const WRAP_UP_STEP: AnalysisStep = { stepId: "wrap-up", label: "Wrapping up", status: "pending" }

type AnalysisRunPanelProps = {
  briefing: string
  onAnalyzed: (analysis: { notes: AnalysisNote[]; proposed: Priority[] }) => void
  onEditBriefing: () => void
  onRunningChange: (running: boolean) => void
  headingRef: RefObject<HTMLHeadingElement | null>
}

/** Analyzes the briefing as soon as it mounts. */
export function AnalysisRunPanel({
  briefing,
  onAnalyzed,
  onEditBriefing,
  onRunningChange,
  headingRef,
}: AnalysisRunPanelProps) {
  const { state, start, stop } = useAnalysisRun()
  const [handedOver, setHandedOver] = useState(false)
  const wrappingUp = state.status === "completed" && !handedOver

  // The view reports the first run as started when it mounts this panel.
  async function analyze() {
    const result = await start(briefing)
    // A completed run stays "running" through the wrap-up, until the hand-over.
    if (result && result.status !== "completed") onRunningChange(false)
  }

  const startOnMount = useEffectEvent(() => {
    if (state.status === "idle") void analyze()
  })
  useEffect(() => startOnMount(), [])

  const handOver = useEffectEvent(() => {
    setHandedOver(true)
    onRunningChange(false)
    onAnalyzed({ notes: toNotes(state.steps), proposed: state.priorities })
  })
  useEffect(() => {
    if (!wrappingUp) return
    const timer = setTimeout(handOver, WRAP_UP_MS)
    return () => clearTimeout(timer)
  }, [wrappingUp])

  // A status change swaps Stop for Retry (and back), removing the button that had focus.
  // Move focus to the heading so keyboard and screen-reader users don't get dropped to <body>.
  const status = state.status === "idle" || wrappingUp ? "running" : state.status
  const previousStatus = useRef(status)
  useEffect(() => {
    if (previousStatus.current === status) return
    previousStatus.current = status
    headingRef.current?.focus()
  }, [status, headingRef])

  return (
    <>
      <LiveRegion message={wrappingUp ? `${WRAP_UP_STEP.label}…` : announce(state)} />
      <AnalysisProgress
        status={status}
        steps={[...state.steps, { ...WRAP_UP_STEP, status: wrappingUp ? "running" : "pending" }]}
        error={state.error}
        onStop={stop}
        onRetry={() => {
          onRunningChange(true)
          void analyze()
        }}
        onEditBriefing={onEditBriefing}
        headingRef={headingRef}
      />
    </>
  )
}

function toNotes(steps: AnalysisStep[]): AnalysisNote[] {
  return steps.flatMap(({ stepId, label, summary }) =>
    summary ? [{ stepId, label, summary }] : [],
  )
}

function announce(state: AnalysisState): string {
  switch (state.status) {
    case "running": {
      const current = state.steps.find((step) => step.status === "running")
      if (current) return `${current.label}…`
      const last = state.steps.findLast((step) => step.status === "done")
      return last ? `${last.label}: done` : "Starting analysis"
    }
    case "stopped":
      return "Analysis stopped"
    // Interrupted and failed render a role="alert", which announces itself.
    default:
      return ""
  }
}
