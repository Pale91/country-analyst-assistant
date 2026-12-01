import { cn } from "cn"
import type { FlowStep } from "../state/analysis-flow-reducer"

export const FLOW_STEPS: { id: FlowStep; label: string }[] = [
  { id: "briefing", label: "Briefing" },
  { id: "priorities", label: "Priorities" },
  { id: "results", label: "Results" },
]

type StepNavProps = {
  current: FlowStep
  availableSteps: FlowStep[]
  /** While a run streams, leaving its view would abort it. */
  locked: boolean
  onSelect: (step: FlowStep) => void
}

export function StepNav({ current, availableSteps, locked, onSelect }: StepNavProps) {
  return (
    <nav aria-label="Steps" className="mb-6 flex justify-center">
      <ol className="flex gap-1 rounded-full bg-brand-foreground/10 p-1">
        {FLOW_STEPS.map((step, index) => {
          const active = step.id === current
          const enabled = availableSteps.includes(step.id) && !locked
          return (
            <li key={step.id}>
              <button
                type="button"
                onClick={() => onSelect(step.id)}
                disabled={!active && !enabled}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-brand-muted sm:px-4",
                  active
                    ? "bg-background text-foreground"
                    : "text-brand-foreground hover:bg-brand-foreground/10 disabled:opacity-50 disabled:hover:bg-transparent",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full text-xs",
                    active ? "bg-primary text-primary-foreground" : "bg-brand-foreground/15",
                  )}
                >
                  {index + 1}
                </span>
                {step.label}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
