import { useState } from "react"
import type { Priority } from "../types"
import { type EditablePriority, PriorityReview } from "./priority-review"

type PrioritiesViewProps = {
  proposed: Priority[]
  /** The priorities the current recommendations were generated with. */
  submitted: Priority[]
  onGenerate: (priorities: Priority[]) => void
  onShowResults: () => void
  onEditBriefing: () => void
}

const toEditable = (priorities: Priority[]): EditablePriority[] =>
  priorities.map((priority) => ({ ...priority, enabled: true }))

const samePriorities = (a: Priority[], b: Priority[]) =>
  a.length === b.length && a.every((item, i) => item.id === b[i].id && item.text === b[i].text)

// Approved priorities first, in their order, then the proposed ones left out, unticked.
function initialItems(proposed: Priority[], submitted: Priority[]): EditablePriority[] {
  if (submitted.length === 0) return toEditable(proposed)
  const approvedIds = new Set(submitted.map((priority) => priority.id))
  const left = proposed.filter((priority) => !approvedIds.has(priority.id))
  return [...toEditable(submitted), ...left.map((priority) => ({ ...priority, enabled: false }))]
}

const isUntouched = (items: EditablePriority[], proposed: Priority[]) =>
  items.every((item) => item.enabled) && samePriorities(items, proposed)

export function PrioritiesView({
  proposed,
  submitted,
  onGenerate,
  onShowResults,
  onEditBriefing,
}: PrioritiesViewProps) {
  const [items, setItems] = useState(() => initialItems(proposed, submitted))

  const approved = items
    .filter((item) => item.enabled)
    .map(({ id, text }) => ({ id, text: text.trim() }))
  const hasResults = submitted.length > 0
  const unchanged = hasResults && samePriorities(approved, submitted)

  return (
    <PriorityReview
      items={items}
      edited={!isUntouched(items, proposed)}
      onChange={setItems}
      onRestore={() => setItems(toEditable(proposed))}
      onGenerate={unchanged ? onShowResults : onGenerate}
      onEditBriefing={onEditBriefing}
      submitLabel={unchanged ? "View recommendations" : "Generate recommendations"}
      submitNote={
        hasResults && !unchanged ? "Generating again replaces the recommendations." : undefined
      }
    />
  )
}
