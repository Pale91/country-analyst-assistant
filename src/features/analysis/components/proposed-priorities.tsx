import type { Ref } from "react"
import { Pencil } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { Priority } from "../types"

type ProposedPrioritiesProps = {
  priorities: Priority[]
  onEditBriefing: () => void
  headingRef?: Ref<HTMLHeadingElement>
}

export function ProposedPriorities({ priorities, onEditBriefing, headingRef }: ProposedPrioritiesProps) {
  return (
    <section aria-labelledby="priorities-heading" className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <h1
          id="priorities-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          Proposed priorities
        </h1>
        <Badge variant="secondary">{priorities.length} proposed</Badge>
      </div>

      <ol className="flex flex-col gap-2">
        {priorities.map((priority, index) => (
          <li key={priority.id} className="flex items-start gap-3 rounded-xl bg-muted px-4 py-3">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary"
            >
              {index + 1}
            </span>
            <span className="pt-0.5">{priority.text}</span>
          </li>
        ))}
      </ol>

      <div className="flex justify-start">
        <Button variant="ghost" className="h-11 rounded-full px-5" onClick={onEditBriefing}>
          <Pencil aria-hidden="true" />
          Edit briefing
        </Button>
      </div>
    </section>
  )
}
