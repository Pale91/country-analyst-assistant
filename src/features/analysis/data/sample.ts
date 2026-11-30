export const SAMPLE_BRIEFING =
  "Solana is a fictional coastal region with high youth unemployment, unreliable transport between rural communities and urban markets, and increasing seasonal flooding. Local authorities have limited funding and need three practical priorities for the next two years."

export type ReferenceNote = {
  id: string
  topic: string
  text: string
}

export const REFERENCE_NOTES: readonly ReferenceNote[] = [
  {
    id: "jobs",
    topic: "Jobs",
    text: "Employers report skills gaps. Small apprenticeship pilots could connect young people with local businesses.",
  },
  {
    id: "transport",
    topic: "Transport",
    text: "Seasonal road closures delay access to markets. Maintaining existing routes may be more feasible than building new ones.",
  },
  {
    id: "flooding",
    topic: "Flooding",
    text: "Drainage maintenance and early warnings could reduce disruption. Local delivery capacity is limited.",
  },
]
