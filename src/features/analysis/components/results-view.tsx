import { useEffect, useEffectEvent } from "react"
import { LiveRegion } from "@/components/live-region"
import { useGenerationRun } from "../hooks/use-generation-run"
import type { ChatTurn, GenerationState } from "../state/generation-reducer"
import type { Priority } from "../types"
import { RecommendationsPanel } from "./recommendations-panel"

type ResultsViewProps = {
  briefing: string
  priorities: Priority[]
  initialTurns: ChatTurn[]
  onSettled: (turns: ChatTurn[]) => void
  onRunningChange: (running: boolean) => void
  onBack: () => void
}

export function ResultsView({
  briefing,
  priorities,
  initialTurns,
  onSettled,
  onRunningChange,
  onBack,
}: ResultsViewProps) {
  const { state, generate, followUp, retry, stop } = useGenerationRun({
    briefing,
    priorities,
    initialTurns,
    onRunningChange,
    onSettled,
  })

  // A fresh view starts generating; one shown again keeps the conversation it has.
  const startFirstRun = useEffectEvent(() => {
    if (state.status === "idle") generate()
  })
  useEffect(() => startFirstRun(), [])

  return (
    <>
      <LiveRegion message={announce(state)} />
      <RecommendationsPanel
        state={state}
        onStop={stop}
        onRetry={retry}
        onRegenerate={generate}
        onFollowUp={followUp}
        onBack={onBack}
      />
    </>
  )
}

function announce(state: GenerationState): string {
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
