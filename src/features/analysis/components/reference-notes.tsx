import { ChevronDown } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import type { ReferenceNote } from "../data/sample"

export function ReferenceNotes({ notes }: { notes: readonly ReferenceNote[] }) {
  return (
    <section aria-labelledby="reference-notes-heading" className="flex flex-col gap-3">
      <h2 id="reference-notes-heading" className="font-semibold">
        Reference notes
      </h2>
      <ul className="flex flex-col gap-2">
        {notes.map((note) => (
          <li key={note.id}>
            <Collapsible className="rounded-xl bg-muted">
              <CollapsibleTrigger className="group flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-4 text-left text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                {note.topic}
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
                />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 pb-3 text-sm text-muted-foreground">
                {note.text}
              </CollapsibleContent>
            </Collapsible>
          </li>
        ))}
      </ul>
    </section>
  )
}
