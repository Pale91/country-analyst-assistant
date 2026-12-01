import { useEffect, useRef, useState } from "react"
import type { AnalysisNote } from "../state/analysis-flow-reducer"
import type { Priority } from "../types"
import { AnalysisRunPanel } from "./analysis-run-panel"
import { BriefingForm } from "./briefing-form"

type BriefingViewProps = {
  /** The briefing last sent for analysis. */
  submitted: string
  /** Whether priorities or recommendations exist that a new analysis would replace. */
  replacesLater: boolean
  onSubmit: (briefing: string) => void
  onAnalyzed: (analysis: { notes: AnalysisNote[]; proposed: Priority[] }) => void
  onRunningChange: (running: boolean) => void
}

export function BriefingView({
  submitted,
  replacesLater,
  onSubmit,
  onAnalyzed,
  onRunningChange,
}: BriefingViewProps) {
  const [analyzing, setAnalyzing] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // Analyze and Edit briefing unmount the button just pressed, so focus goes to the new heading.
  const previousAnalyzing = useRef(analyzing)
  useEffect(() => {
    if (previousAnalyzing.current === analyzing) return
    previousAnalyzing.current = analyzing
    headingRef.current?.focus()
  }, [analyzing])

  if (analyzing) {
    return (
      <AnalysisRunPanel
        briefing={submitted}
        onAnalyzed={(analysis) => {
          setAnalyzing(false)
          onAnalyzed(analysis)
        }}
        onEditBriefing={() => setAnalyzing(false)}
        onRunningChange={onRunningChange}
        headingRef={headingRef}
      />
    )
  }

  return (
    <BriefingForm
      submitted={submitted}
      replacesLater={replacesLater}
      onSubmit={(briefing) => {
        onSubmit(briefing)
        onRunningChange(true)
        setAnalyzing(true)
      }}
      headingRef={headingRef}
    />
  )
}
