import { RotateCcw } from "lucide-react"
import { Activity, useEffect, useReducer, useRef, useState } from "react"
import { Card } from "@/components/ui/card"
import { REFERENCE_NOTES } from "../data/sample"
import { type SavedAnalysis, saveAnalysis } from "../services/analysis-storage"
import {
  type FlowStep,
  analysisFlowReducer,
  getAvailableSteps,
  initialAnalysisFlowState,
} from "../state/analysis-flow-reducer"
import { BriefingView } from "./briefing-view"
import { PrioritiesView } from "./priorities-view"
import { ReferenceNotes } from "./reference-notes"
import { ResultsView } from "./results-view"
import { StepNav } from "./step-nav"

const CARD_CLASS = "rounded-2xl [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]"

type AnalysisFlowProps = {
  initial?: SavedAnalysis | null
  onStartOver?: () => void
}

export function AnalysisFlow({ initial, onStartOver }: AnalysisFlowProps) {
  const [state, dispatch] = useReducer(
    analysisFlowReducer,
    initial?.state ?? initialAnalysisFlowState,
  )
  const [step, setStep] = useState<FlowStep>(() =>
    initial && getAvailableSteps(initial.state).includes(initial.step) ? initial.step : "briefing",
  )
  const [running, setRunning] = useState(false)
  // Each Generate starts a new conversation, so the results view is remounted.
  const [generation, setGeneration] = useState(0)
  const viewsRef = useRef<HTMLDivElement>(null)

  const availableSteps = getAvailableSteps(state)
  const mode = (view: FlowStep) => (view === step ? "visible" : "hidden")

  useEffect(() => saveAnalysis({ state, step }), [state, step])

  const previousStep = useRef(step)
  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    viewsRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] h1`)?.focus()
  }, [step])

  return (
    <>
      <div className="mb-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
        <StepNav
          current={step}
          availableSteps={availableSteps}
          locked={running}
          onSelect={setStep}
        />
        {onStartOver && state.briefing && (
          <button
            type="button"
            onClick={onStartOver}
            disabled={running}
            className="flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-brand-foreground/80 outline-none hover:bg-brand-foreground/10 hover:text-brand-foreground focus-visible:ring-3 focus-visible:ring-brand-muted disabled:opacity-50 disabled:hover:bg-transparent sm:h-12 sm:gap-2 sm:bg-brand-foreground/10 sm:px-4 sm:text-brand-foreground sm:hover:bg-brand-foreground/20 sm:disabled:hover:bg-brand-foreground/10"
          >
            <RotateCcw aria-hidden="true" className="size-3.5 sm:size-4" />
            Start over
          </button>
        )}
      </div>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <Card className={`${CARD_CLASS} flex-1`}>
          <div ref={viewsRef} className="px-(--card-spacing)">
            {/* Hidden views keep their drafts; views whose input was reset are unmounted. */}
            <Activity mode={mode("briefing")}>
              <div data-step="briefing">
                <BriefingView
                  submitted={state.briefing}
                  replacesLater={availableSteps.length > 1}
                  onSubmit={(briefing) => dispatch({ type: "briefingSubmitted", briefing })}
                  onAnalyzed={({ notes, proposed }) => {
                    dispatch({ type: "analyzed", notes, proposed })
                    setStep("priorities")
                  }}
                  onRunningChange={setRunning}
                />
              </div>
            </Activity>
            {availableSteps.includes("priorities") && (
              <Activity mode={mode("priorities")}>
                <div data-step="priorities">
                  <PrioritiesView
                    proposed={state.proposed}
                    submitted={state.priorities}
                    onGenerate={(priorities) => {
                      dispatch({ type: "prioritiesSubmitted", priorities })
                      setGeneration((count) => count + 1)
                      setStep("results")
                    }}
                    onShowResults={() => setStep("results")}
                    onEditBriefing={() => setStep("briefing")}
                  />
                </div>
              </Activity>
            )}
            {availableSteps.includes("results") && (
              <Activity mode={mode("results")}>
                <div data-step="results">
                  <ResultsView
                    key={generation}
                    briefing={state.briefing}
                    priorities={state.priorities}
                    initialTurns={state.result}
                    onSettled={(turns) => dispatch({ type: "resultSettled", turns })}
                    onRunningChange={setRunning}
                    onBack={() => setStep("priorities")}
                  />
                </div>
              </Activity>
            )}
          </div>
        </Card>

        {state.briefing && (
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
                {state.notes.length > 0 && (
                  <ul className="flex flex-col gap-1 text-sm">
                    {state.notes.map((note) => (
                      <li key={note.stepId}>
                        <span className="font-medium">{note.label}:</span>{" "}
                        <span className="text-muted-foreground">{note.summary}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </Card>
            {state.priorities.length > 0 && (
              <Card className={CARD_CLASS}>
                <section
                  aria-labelledby="approved-priorities-heading"
                  className="flex flex-col gap-2 px-(--card-spacing)"
                >
                  <h2 id="approved-priorities-heading" className="font-semibold">
                    Priorities
                  </h2>
                  <ol className="list-decimal pl-5 text-sm text-muted-foreground">
                    {state.priorities.map((priority) => (
                      <li key={priority.id}>{priority.text}</li>
                    ))}
                  </ol>
                </section>
              </Card>
            )}
            {state.proposed.length > 0 && (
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
