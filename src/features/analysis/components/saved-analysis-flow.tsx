import { Suspense } from "react"
import { Card } from "@/components/ui/card"
import { RestoredAnalysisFlow } from "./restored-analysis-flow"

export function SavedAnalysisFlow() {
  return (
    <Suspense fallback={<Card aria-busy="true" className="h-96 animate-pulse rounded-2xl" />}>
      <RestoredAnalysisFlow />
    </Suspense>
  )
}
