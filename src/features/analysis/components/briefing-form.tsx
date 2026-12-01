import { useState, type FormEvent, type Ref } from "react"
import { ArrowRight, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SAMPLE_BRIEFING } from "../data/sample"
import { LIMITS } from "../types"

type BriefingFormProps = {
  /** The briefing last sent for analysis, if any. */
  submitted: string
  /** Whether priorities or recommendations exist that a new analysis would replace. */
  replacesLater: boolean
  onSubmit: (briefing: string) => void
  headingRef?: Ref<HTMLHeadingElement>
}

export function BriefingForm({
  submitted,
  replacesLater,
  onSubmit,
  headingRef,
}: BriefingFormProps) {
  const [value, setValue] = useState(submitted)
  const [attempted, setAttempted] = useState(false)
  const edited = submitted !== "" && value.trim() !== submitted
  const length = value.trim().length
  const tooShort = length < LIMITS.briefingMin
  const showError = attempted && tooShort

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttempted(true)
    if (!tooShort) onSubmit(value.trim())
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-tight outline-none"
      >
        What&apos;s the briefing?
      </h1>

      <div className="flex flex-col gap-2">
        <Label htmlFor="briefing">Briefing</Label>
        <Textarea
          id="briefing"
          rows={8}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={LIMITS.briefingMax}
          placeholder="Region, challenges, constraints, and what decision-makers need…"
          aria-invalid={showError}
          aria-describedby="briefing-help"
          className="min-h-40 rounded-xl bg-muted px-3.5 py-3"
        />
        <div id="briefing-help" className="flex justify-between gap-4 text-sm">
          <span className="text-destructive">
            {showError && `Add at least ${LIMITS.briefingMin} characters.`}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {value.length} / {LIMITS.briefingMax}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Button
          type="button"
          variant="secondary"
          className="h-11 rounded-full px-5"
          onClick={() => setValue(SAMPLE_BRIEFING)}
        >
          <FileText aria-hidden="true" />
          Use example
        </Button>
        <Button type="submit" className="h-11 rounded-full px-6">
          Analyze
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
      {edited && replacesLater && (
        <div className="-mt-2 flex flex-wrap items-center justify-end gap-x-3 text-sm text-muted-foreground">
          Analyzing again replaces the priorities and recommendations.
          <Button variant="link" className="h-11 px-0" onClick={() => setValue(submitted)}>
            Discard edit
          </Button>
        </div>
      )}
    </form>
  )
}
