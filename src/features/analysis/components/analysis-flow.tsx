"use client"

import { useEffect, useRef, useState } from "react"
import { LiveRegion } from "@/components/live-region"
import { Card } from "@/components/ui/card"
import { REFERENCE_NOTES, SAMPLE_BRIEFING } from "../data/sample"
import { useAnalysisRun } from "../hooks/use-analysis-run"
import type { AnalysisState } from "../state/analysis-reducer"
import { AnalysisProgress } from "./analysis-progress"
import { BriefingForm } from "./briefing-form"
import { ProposedPriorities } from "./proposed-priorities"
import { ReferenceNotes } from "./reference-notes"

const CARD_CLASS = "rounded-2xl [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]"

export function AnalysisFlow() {
  const [briefing, setBriefing] = useState("")
  const { state, start, stop, retry, reset } = useAnalysisRun()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const previousStatus = useRef(state.status)

  // The control the user pressed (Analyze, Stop, Retry) unmounts on each status change, so focus goes to the new heading.
  useEffect(() => {
    if (previousStatus.current === state.status) return
    previousStatus.current = state.status
    headingRef.current?.focus()
  }, [state.status])

  const showSidebar = state.status !== "idle"

  return (
    <>
      <LiveRegion message={announce(state)} />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <Card className={`${CARD_CLASS} flex-1`}>
          <div className="px-(--card-spacing)">
            {state.status === "idle" && (
              <BriefingForm
                value={briefing}
                onChange={setBriefing}
                onSubmit={start}
                onLoadExample={() => setBriefing(SAMPLE_BRIEFING)}
                headingRef={headingRef}
              />
            )}
            {state.status === "completed" && (
              <ProposedPriorities priorities={state.priorities} onEditBriefing={reset} headingRef={headingRef} />
            )}
            {state.status !== "idle" && state.status !== "completed" && (
              <AnalysisProgress
                status={state.status}
                steps={state.steps}
                error={state.error}
                onStop={stop}
                onRetry={retry}
                onEditBriefing={reset}
                headingRef={headingRef}
              />
            )}
          </div>
        </Card>

        {showSidebar && (
          <aside aria-label="Context" className="flex w-full flex-col gap-6 lg:w-80">
            <Card className={CARD_CLASS}>
              <section aria-labelledby="briefing-summary-heading" className="flex flex-col gap-2 px-(--card-spacing)">
                <h2 id="briefing-summary-heading" className="font-semibold">
                  Briefing
                </h2>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">{state.briefing}</p>
              </section>
            </Card>
            {state.status === "completed" && (
              <Card className={CARD_CLASS}>
                <div className="px-(--card-spacing)">
                  <ReferenceNotes notes={REFERENCE_NOTES} />
                </div>
              </Card>
            )}
          </aside>
        )}
      </div>
    </>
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
    case "completed":
      return `${state.priorities.length} priorities proposed`
    case "stopped":
      return "Analysis stopped"
    // Interrupted and failed render a role="alert", which announces itself.
    default:
      return ""
  }
}
