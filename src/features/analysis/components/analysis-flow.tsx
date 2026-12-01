"use client"

import { useEffect, useRef, useState } from "react"
import { LiveRegion } from "@/components/live-region"
import { Card } from "@/components/ui/card"
import { REFERENCE_NOTES, SAMPLE_BRIEFING } from "../data/sample"
import { useAnalysisRun } from "../hooks/use-analysis-run"
import { useGenerationRun } from "../hooks/use-generation-run"
import type { AnalysisState, AnalysisStep } from "../state/analysis-reducer"
import type { GenerationState } from "../state/generation-reducer"
import { AnalysisProgress } from "./analysis-progress"
import { BriefingForm } from "./briefing-form"
import { type EditablePriority, PriorityReview } from "./priority-review"
import { RecommendationsPanel } from "./recommendations-panel"
import { ReferenceNotes } from "./reference-notes"

const CARD_CLASS = "rounded-2xl [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]"

// Purely visual: holds the finished steps on screen briefly before swapping to the priorities.
const WRAP_UP_MS = 2000
const WRAP_UP_STEP: AnalysisStep = { stepId: "wrap-up", label: "Wrapping up", status: "pending" }

export function AnalysisFlow() {
  const [briefing, setBriefing] = useState("")
  const { state, start, stop, retry, reset } = useAnalysisRun()
  const generation = useGenerationRun()
  // The user's edits to the proposed priorities, reset whenever a new analysis completes.
  const [review, setReview] = useState<{ runId: string | null; items: EditablePriority[] }>({
    runId: null,
    items: [],
  })
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [revealedRunId, setRevealedRunId] = useState<string | null>(null)

  const completed = state.status === "completed"
  const wrappingUp = completed && revealedRunId !== state.runId

  useEffect(() => {
    if (!completed) return
    const timer = setTimeout(() => setRevealedRunId(state.runId), WRAP_UP_MS)
    return () => clearTimeout(timer)
  }, [completed, state.runId])

  const generating = generation.state.status !== "idle"
  // The wrap-up is still the running view, so focus stays put until the priorities appear.
  // Within the results view focus is handled by the panel, so status changes there don't move it.
  const viewStatus = generating ? "results" : wrappingUp ? "running" : state.status
  const previousViewStatus = useRef(viewStatus)

  // The control the user pressed (Analyze, Stop, Retry) unmounts on each status change, so focus goes to the new heading.
  useEffect(() => {
    if (previousViewStatus.current === viewStatus) return
    previousViewStatus.current = viewStatus
    headingRef.current?.focus()
  }, [viewStatus])

  const showSidebar = state.status !== "idle"
  const showPriorities = completed && !wrappingUp

  const proposedItems = () => state.priorities.map((priority) => ({ ...priority, enabled: true }))
  if (completed && review.runId !== state.runId)
    setReview({ runId: state.runId, items: proposedItems() })
  const edited = JSON.stringify(review.items) !== JSON.stringify(proposedItems())

  // The briefing is the input to everything after it, so editing it discards the results too.
  function editBriefing() {
    generation.reset()
    reset()
  }

  return (
    <>
      <LiveRegion
        message={
          generating
            ? announceGeneration(generation.state)
            : wrappingUp
              ? `${WRAP_UP_STEP.label}…`
              : announce(state)
        }
      />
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
            {showPriorities && !generating && (
              <PriorityReview
                items={review.items}
                edited={edited}
                onChange={(items) => setReview({ runId: state.runId, items })}
                onRestore={() => setReview({ runId: state.runId, items: proposedItems() })}
                onGenerate={(priorities) => generation.generate(state.briefing, priorities)}
                onEditBriefing={editBriefing}
                headingRef={headingRef}
              />
            )}
            {showPriorities && generating && (
              <RecommendationsPanel
                state={generation.state}
                onStop={generation.stop}
                onRetry={generation.retry}
                onRegenerate={() =>
                  generation.generate(generation.state.briefing, generation.state.priorities)
                }
                onFollowUp={generation.followUp}
                onBack={generation.reset}
                headingRef={headingRef}
              />
            )}
            {state.status !== "idle" && (!completed || wrappingUp) && (
              <AnalysisProgress
                status={state.status}
                steps={[
                  ...state.steps,
                  { ...WRAP_UP_STEP, status: wrappingUp ? "running" : "pending" },
                ]}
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
              <section
                aria-labelledby="briefing-summary-heading"
                className="flex flex-col gap-2 px-(--card-spacing)"
              >
                <h2 id="briefing-summary-heading" className="font-semibold">
                  Briefing
                </h2>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                  {state.briefing}
                </p>
              </section>
            </Card>
            {showPriorities && generating && (
              <Card className={CARD_CLASS}>
                <section
                  aria-labelledby="approved-priorities-heading"
                  className="flex flex-col gap-2 px-(--card-spacing)"
                >
                  <h2 id="approved-priorities-heading" className="font-semibold">
                    Priorities
                  </h2>
                  <ol className="list-decimal pl-5 text-sm text-muted-foreground">
                    {generation.state.priorities.map((priority) => (
                      <li key={priority.id}>{priority.text}</li>
                    ))}
                  </ol>
                </section>
              </Card>
            )}
            {showPriorities && (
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

function announceGeneration(state: GenerationState): string {
  switch (state.status) {
    case "running":
      return "Generating recommendations"
    case "completed":
      return "Recommendations ready"
    case "stopped":
      return "Generation stopped"
    // Interrupted and failed render an alert, which announces itself.
    default:
      return ""
  }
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
