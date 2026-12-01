"use client"

import { Suspense, use, useState } from "react"
import { browser } from "react-dom"
import { Card } from "@/components/ui/card"
import { loadAnalysis } from "../services/analysis-storage"
import { AnalysisFlow } from "./analysis-flow"

export function SavedAnalysisFlow() {
  return (
    <Suspense fallback={<Card aria-busy="true" className="h-96 animate-pulse rounded-2xl" />}>
      <RestoredAnalysisFlow />
    </Suspense>
  )
}

function RestoredAnalysisFlow() {
  use(browser("The saved analysis is stored in localStorage."))
  const [initial] = useState(loadAnalysis)
  return <AnalysisFlow initial={initial} />
}
