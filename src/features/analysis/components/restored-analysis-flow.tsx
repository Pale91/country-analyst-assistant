"use client"

import { use, useEffect, useState } from "react"
import { browser } from "react-dom"
import { clearAnalysis, loadAnalysis } from "../services/analysis-storage"
import { AnalysisFlow } from "./analysis-flow"

export function RestoredAnalysisFlow() {
  use(browser("The saved analysis is stored in localStorage."))
  const [initial, setInitial] = useState(loadAnalysis)
  // A new session remounts the flow, which drops every draft and stops any run.
  const [session, setSession] = useState(0)

  function startOver() {
    clearAnalysis()
    setInitial(null)
    setSession((count) => count + 1)
  }

  // Start over unmounts the button just pressed, so focus goes to the empty briefing.
  useEffect(() => {
    if (session > 0) document.querySelector<HTMLElement>('[data-step="briefing"] h1')?.focus()
  }, [session])

  return <AnalysisFlow key={session} initial={initial} onStartOver={startOver} />
}
