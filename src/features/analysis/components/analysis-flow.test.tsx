// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { beforeEach, describe, expect, it } from "vitest"
import { SAMPLE_BRIEFING } from "../data/sample"
import { GENERATE_PROMPT } from "../hooks/use-generation-run"
import { type MockRun, mockApi } from "../test/api-mock"
import { ANALYSIS_STEPS, type AnalyzeRequest, type GenerateRequest } from "../types"
import { AnalysisFlow } from "./analysis-flow"
import { SavedAnalysisFlow } from "./saved-analysis-flow"

const api = mockApi()

const PROPOSED = [
  { id: "jobs", text: "Launch apprenticeship pilots." },
  { id: "transport", text: "Maintain rural routes." },
  { id: "flooding", text: "Fund drainage maintenance." },
]
const ANSWER_ITEM = "Start small apprenticeship pilots."
const ANSWER = `## Jobs\n\n- ${ANSWER_ITEM}`

// The progress panel holds the finished steps on screen for 2s before showing the priorities.
const AFTER_WRAP_UP = { timeout: 3000 }

function setup() {
  const user = userEvent.setup()
  render(<AnalysisFlow />)
  return user
}

async function analyzeSample(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Use example" }))
  await user.click(screen.getByRole("button", { name: "Analyze" }))
  return api.analyze.getRun()
}

function finishAnalysis(run: MockRun<AnalyzeRequest>) {
  for (const step of ANALYSIS_STEPS) {
    run.send("step.started", step)
    run.send("step.completed", { stepId: step.stepId, summary: `${step.label} done.` })
  }
  run.send("priorities.proposed", { priorities: PROPOSED })
  run.send("run.completed", {})
}

function answer(run: MockRun<GenerateRequest>, text: string) {
  run.send("response.delta", { text })
  run.send("run.completed", {})
}

beforeEach(() => localStorage.clear())

describe("AnalysisFlow", () => {
  it("turns a briefing into recommendations and answers a follow-up", async () => {
    const user = setup()
    await user.click(screen.getByRole("button", { name: "Use example" }))
    expect(screen.getByRole("textbox", { name: "Briefing" })).toHaveValue(SAMPLE_BRIEFING)
    await user.click(screen.getByRole("button", { name: "Analyze" }))

    const analysis = await api.analyze.getRun()
    expect(analysis.body.briefing).toBe(SAMPLE_BRIEFING)
    const [analyzeStep, referencesStep] = ANALYSIS_STEPS
    const analyzeSummary = "Read 40 words."
    const referencesSummary = "Checked 3 notes."
    analysis.send("step.started", analyzeStep)
    analysis.send("step.completed", { stepId: analyzeStep.stepId, summary: analyzeSummary })
    expect(await screen.findByText(analyzeSummary)).toBeVisible()
    analysis.send("step.started", referencesStep)
    analysis.send("step.completed", { stepId: referencesStep.stepId, summary: referencesSummary })
    analysis.send("priorities.proposed", { priorities: PROPOSED })
    analysis.send("run.completed", {})
    expect(await screen.findByText(referencesSummary)).toBeVisible()

    expect(
      await screen.findByRole("heading", { name: "Review priorities" }, AFTER_WRAP_UP),
    ).toHaveFocus()
    await user.click(screen.getByRole("button", { name: "Generate recommendations" }))

    const generation = await api.generate.getRun()
    expect(generation.body.priorities).toEqual(PROPOSED)
    expect(generation.body.messages).toEqual([{ role: "user", content: GENERATE_PROMPT }])

    generation.send("response.delta", { text: "## Jobs\n\n- Start " })
    expect(await screen.findByRole("heading", { name: "Jobs" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Stop generating" })).toBeVisible()
    answer(generation, "small apprenticeship pilots.")
    expect(await screen.findByRole("button", { name: "Send question" })).toBeVisible()
    expect(screen.getByText(ANSWER_ITEM)).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Copy" }))
    expect(await navigator.clipboard.readText()).toBe(ANSWER)

    await user.type(
      screen.getByRole("textbox", { name: "Ask a follow-up question" }),
      "Which one first?{Enter}",
    )
    const followUp = await api.generate.getRun()
    expect(followUp.body.messages).toEqual([
      { role: "user", content: GENERATE_PROMPT },
      { role: "assistant", content: ANSWER },
      { role: "user", content: "Which one first?" },
    ])
    const followUpAnswer = "Start with jobs."
    answer(followUp, followUpAnswer)
    expect(await screen.findByText(followUpAnswer)).toBeVisible()
    expect(screen.getByText("Which one first?")).toBeVisible()
  })

  it("stops an analysis and retries it as a new run", async () => {
    const user = setup()
    const first = await analyzeSample(user)
    first.send("step.started", ANALYSIS_STEPS[0])
    expect(await screen.findByText(ANALYSIS_STEPS[0].label)).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Stop" }))
    await waitFor(() => expect(first.signal.aborted).toBe(true))
    expect(await screen.findByRole("heading", { name: "Analysis stopped" })).toHaveFocus()
    expect(screen.getByText("Stopped. Your briefing is kept.")).toBeVisible()
    expect(screen.getByRole("button", { name: "Edit briefing" })).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Retry" }))
    const second = await api.analyze.getRun()
    expect(second.body.runId).not.toBe(first.body.runId)
    expect(second.body.briefing).toBe(SAMPLE_BRIEFING)
    finishAnalysis(second)
    expect(
      await screen.findByRole("heading", { name: "Review priorities" }, AFTER_WRAP_UP),
    ).toBeVisible()
  })

  it("keeps a stopped answer and replaces it on retry", async () => {
    const user = setup()
    finishAnalysis(await analyzeSample(user))
    await user.click(
      await screen.findByRole("button", { name: "Generate recommendations" }, AFTER_WRAP_UP),
    )

    const first = await api.generate.getRun()
    const partialItem = "Start small"
    first.send("response.delta", { text: `## Jobs\n\n- ${partialItem}` })
    expect(await screen.findByText(partialItem)).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Stop generating" }))
    await waitFor(() => expect(first.signal.aborted).toBe(true))
    expect(await screen.findByText("Stopped")).toBeVisible()
    expect(screen.getByText(partialItem)).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Retry" }))
    const second = await api.generate.getRun()
    expect(second.body.runId).not.toBe(first.body.runId)
    // The stopped partial answer is never sent back to the model.
    expect(second.body.messages).toEqual([{ role: "user", content: GENERATE_PROMPT }])
    answer(second, ANSWER)
    expect(await screen.findByText(ANSWER_ITEM)).toBeVisible()
    expect(screen.queryByText("Stopped")).not.toBeInTheDocument()
    expect(screen.queryByText(partialItem)).not.toBeInTheDocument()
  })

  it("restores the analysis after a refresh", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<SavedAnalysisFlow />)
    finishAnalysis(await analyzeSample(user))
    const edited = "Launch apprenticeship pilots with local employers."
    const firstPriority = await screen.findByRole("textbox", { name: "Priority 1" }, AFTER_WRAP_UP)
    await user.clear(firstPriority)
    await user.type(firstPriority, edited)
    await user.click(screen.getByRole("checkbox", { name: "Include priority 3" }))
    await user.click(screen.getByRole("button", { name: "Generate recommendations" }))
    answer(await api.generate.getRun(), ANSWER)
    expect(await screen.findByText(ANSWER_ITEM)).toBeVisible()

    unmount()
    render(<SavedAnalysisFlow />)
    expect(await screen.findByText(ANSWER_ITEM)).toBeVisible()
    const steps = within(screen.getByRole("navigation", { name: "Steps" }))
    await user.click(steps.getByRole("button", { name: /Priorities/ }))
    // The review shows what was approved, not the original proposal.
    expect(await screen.findByRole("textbox", { name: "Priority 1" })).toHaveValue(edited)
    expect(screen.getByRole("checkbox", { name: "Include priority 3" })).not.toBeChecked()
    expect(screen.getByRole("button", { name: "View recommendations" })).toBeVisible()
  })

  it("starts fresh when the saved analysis is unreadable", async () => {
    localStorage.setItem("analysis:v1", "{not json")
    render(<SavedAnalysisFlow />)
    expect(await screen.findByRole("button", { name: "Use example" })).toBeVisible()
  })

  it("starts over with an empty briefing that stays empty after a refresh", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<SavedAnalysisFlow />)
    finishAnalysis(await analyzeSample(user))
    await screen.findByRole("heading", { name: "Review priorities" }, AFTER_WRAP_UP)

    await user.click(screen.getByRole("button", { name: "Start over" }))
    expect(screen.getByRole("textbox", { name: "Briefing" })).toHaveValue("")
    const steps = within(screen.getByRole("navigation", { name: "Steps" }))
    expect(steps.getByRole("button", { name: /Priorities/ })).toBeDisabled()

    unmount()
    render(<SavedAnalysisFlow />)
    expect(await screen.findByRole("textbox", { name: "Briefing" })).toHaveValue("")
  })
})
