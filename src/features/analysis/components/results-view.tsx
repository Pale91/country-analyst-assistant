import { useEffect, useEffectEvent } from "react"
import { useGenerationRun } from "../hooks/use-generation-run"
import type { ChatTurn } from "../state/generation-reducer"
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
    <RecommendationsPanel
      state={state}
      onStop={stop}
      onRetry={retry}
      onRegenerate={generate}
      onFollowUp={followUp}
      onBack={onBack}
    />
  )
}
