import type { Ref } from "react"
import { AlertCircle, Check, Loader2, Pencil, RotateCw, Square } from "lucide-react"
import { cn } from "cn"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import type { AnalysisState, AnalysisStep } from "../state/analyze-run-reducer"

type AnalysisProgressProps = Pick<AnalysisState, "status" | "steps" | "error"> & {
  onStop: () => void
  onRetry: () => void
  onEditBriefing: () => void
  headingRef?: Ref<HTMLHeadingElement>
}

const HEADINGS: Partial<Record<AnalysisState["status"], string>> = {
  running: "Analyzing",
  completed: "Analyzing",
  stopped: "Analysis stopped",
  interrupted: "Analysis interrupted",
  failed: "Analysis failed",
}

export function AnalysisProgress({
  status,
  steps,
  error,
  onStop,
  onRetry,
  onEditBriefing,
  headingRef,
}: AnalysisProgressProps) {
  const done = steps.filter((step) => step.status === "done").length
  const percent = Math.round((done / steps.length) * 100)
  const running = status === "running"
  const finished = status === "completed"

  return (
    <section aria-labelledby="analysis-heading" className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-4">
        <h1
          id="analysis-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          {HEADINGS[status] ?? "Analysis"}
        </h1>
        <span className="text-sm font-medium text-primary tabular-nums">{percent}%</span>
      </div>

      <Progress value={percent} aria-label="Analysis progress" className="h-2" />

      <ol className="flex flex-col gap-2">
        {steps.map((step, index) => (
          <StepRow key={step.stepId} step={step} number={index + 1} />
        ))}
      </ol>

      {!running && !finished && <RunAlert status={status} error={error} onRetry={onRetry} />}

      <div className="flex flex-wrap justify-end gap-3">
        {finished ? null : running ? (
          <Button variant="outline" className="h-11 rounded-full px-5" onClick={onStop}>
            <Square aria-hidden="true" className="size-3 fill-current" />
            Stop
          </Button>
        ) : (
          <Button variant="ghost" className="h-11 rounded-full px-5" onClick={onEditBriefing}>
            <Pencil aria-hidden="true" />
            Edit briefing
          </Button>
        )}
      </div>
    </section>
  )
}

const STEP_STATE_TEXT = { pending: "not started", running: "in progress", done: "done" } as const

function StepRow({ step, number }: { step: AnalysisStep; number: number }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-muted px-4 py-3">
      <span
        aria-hidden="true"
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
          step.status === "done" && "bg-success text-success-foreground",
          step.status === "running" && "bg-secondary text-primary",
          step.status === "pending" && "border border-input text-muted-foreground",
        )}
      >
        {step.status === "done" && <Check className="size-3.5" strokeWidth={3} />}
        {step.status === "running" && <Loader2 className="size-4 animate-spin" />}
        {step.status === "pending" && number}
      </span>
      <span
        className={cn("flex-1 font-medium", step.status === "pending" && "text-muted-foreground")}
      >
        {step.label}
        <span className="sr-only">, {STEP_STATE_TEXT[step.status]}</span>
      </span>
      {step.status === "done" && step.summary && (
        <span className="text-sm text-muted-foreground">{step.summary}</span>
      )}
    </li>
  )
}

type RunAlertProps = Pick<AnalysisState, "status" | "error"> & { onRetry: () => void }

function RunAlert({ status, error, onRetry }: RunAlertProps) {
  if (status === "stopped") {
    // Announced through the page's live region; a stop is not an error.
    return (
      <Alert role="none" className="border-border bg-muted">
        <AlertDescription className="text-foreground">
          Stopped. Your briefing is kept.
        </AlertDescription>
        <AlertActionButton onClick={onRetry} label="Retry" />
      </Alert>
    )
  }

  if (status === "interrupted") {
    return (
      <Alert className="border-warning bg-warning text-warning-foreground">
        <AlertCircle aria-hidden="true" />
        <AlertDescription className="text-warning-foreground">
          The connection dropped before the analysis finished.
        </AlertDescription>
        <AlertActionButton onClick={onRetry} label="Retry" />
      </Alert>
    )
  }

  if (status === "failed" && error) {
    return (
      <Alert variant="destructive" className="border-destructive-muted bg-destructive-muted">
        <AlertCircle aria-hidden="true" />
        <AlertDescription className="text-destructive">
          {error.message} <span className="font-mono text-xs opacity-80">{error.code}</span>
        </AlertDescription>
        {/* Not retryable: the same input would fail again, so only "Edit briefing" below is offered. */}
        {error.retryable && <AlertActionButton onClick={onRetry} label="Try again" />}
      </Alert>
    )
  }

  return null
}

function AlertActionButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <div className="col-span-full mt-2 flex justify-end">
      <Button size="sm" className="h-10 rounded-full px-4" onClick={onClick}>
        <RotateCw aria-hidden="true" />
        {label}
      </Button>
    </div>
  )
}
