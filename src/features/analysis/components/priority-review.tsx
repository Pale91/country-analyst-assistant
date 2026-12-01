import { useEffect, useRef, useState, type Ref } from "react"
import { ChevronDown, ChevronUp, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react"
import { cn } from "cn"
import { LiveRegion } from "@/components/live-region"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { LIMITS, PRIORITY_TEXT_MAX, type Priority } from "../types"

export type EditablePriority = Priority & { enabled: boolean }

type PriorityReviewProps = {
  items: EditablePriority[]
  edited: boolean
  onChange: (items: EditablePriority[]) => void
  onRestore: () => void
  onGenerate: (priorities: Priority[]) => void
  onEditBriefing: () => void
  submitLabel?: string
  submitNote?: string
  headingRef?: Ref<HTMLHeadingElement>
}

const inputId = (id: string) => `priority-${id}`

export function PriorityReview({
  items,
  edited,
  onChange,
  onRestore,
  onGenerate,
  onEditBriefing,
  submitLabel = "Generate recommendations",
  submitNote,
  headingRef,
}: PriorityReviewProps) {
  const [attempted, setAttempted] = useState(false)
  const focusIdRef = useRef<string | null>(null)
  const [announcement, setAnnouncement] = useState("")

  const selected = items.filter((item) => item.enabled)
  const emptySelected = selected.filter((item) => !item.text.trim())
  const atMax = items.length >= LIMITS.prioritiesMax
  const blocker =
    selected.length === 0
      ? "Select at least one priority."
      : emptySelected.length > 0
        ? "Fill in or remove the empty priorities."
        : null

  // Focus moves after the list re-renders: to a new row, or to a neighbour of a removed one.
  useEffect(() => {
    if (!focusIdRef.current) return
    document.getElementById(focusIdRef.current)?.focus()
    focusIdRef.current = null
  }, [items])

  const update = (id: string, patch: Partial<EditablePriority>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)))

  function remove(index: number) {
    const next = items.filter((_, i) => i !== index)
    onChange(next)
    const neighbour = next[index] ?? next[index - 1]
    focusIdRef.current = neighbour ? inputId(neighbour.id) : "add-priority"
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction
    const next = [...items]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
    const { id } = items[index]
    // Keep focus on the same arrow unless it just became disabled at the end of the list.
    const atEdge = target === 0 || target === items.length - 1
    const keep = direction === -1 ? "up" : "down"
    const other = direction === -1 ? "down" : "up"
    focusIdRef.current = `move-${atEdge ? other : keep}-${id}`
    setAnnouncement(`Moved to position ${target + 1} of ${items.length}`)
  }

  function add() {
    const id = `custom-${crypto.randomUUID()}`
    onChange([...items, { id, text: "", enabled: true }])
    focusIdRef.current = inputId(id)
  }

  function generate() {
    setAttempted(true)
    if (blocker) return
    onGenerate(selected.map(({ id, text }) => ({ id, text: text.trim() })))
  }

  return (
    <section aria-labelledby="priorities-heading" className="flex flex-col gap-5">
      <LiveRegion message={announcement} />
      <div className="flex items-center justify-between gap-4">
        <h1
          id="priorities-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          Review priorities
        </h1>
        <Badge variant="secondary">
          {selected.length} of {items.length} selected
        </Badge>
      </div>
      <p className="-mt-3 text-sm text-muted-foreground">
        Edit, reorder, untick or remove the suggestions, or add your own. Only selected priorities
        are used, in this order.
      </p>

      <ol className="flex flex-col gap-2">
        {items.map((item, index) => {
          const number = index + 1
          const invalid = attempted && item.enabled && !item.text.trim()
          return (
            <li
              key={item.id}
              className={cn(
                "flex flex-wrap items-start gap-x-3 gap-y-1 rounded-xl bg-muted px-3 py-3 sm:flex-nowrap",
                !item.enabled && "opacity-60",
              )}
            >
              <Checkbox
                checked={item.enabled}
                onCheckedChange={(checked) => update(item.id, { enabled: checked === true })}
                aria-label={`Include priority ${number}`}
                className="mt-2.5 size-5"
              />
              <div className="flex min-w-0 flex-1 basis-[calc(100%-2rem)] flex-col gap-1 sm:basis-0">
                <Textarea
                  id={inputId(item.id)}
                  value={item.text}
                  onChange={(event) => update(item.id, { text: event.target.value })}
                  maxLength={PRIORITY_TEXT_MAX}
                  rows={1}
                  placeholder="Describe the priority…"
                  aria-label={`Priority ${number}`}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? `${inputId(item.id)}-error` : undefined}
                  className={cn(
                    "min-h-10 resize-none border-transparent bg-background",
                    !item.enabled && "line-through",
                  )}
                />
                {invalid && (
                  <span id={`${inputId(item.id)}-error`} className="text-sm text-destructive">
                    Add text or remove this priority.
                  </span>
                )}
              </div>
              {/* Below the text on phones, beside it from sm up. */}
              <div className="ml-auto flex shrink-0 items-center sm:ml-0 sm:items-start">
                <div className="flex sm:flex-col">
                  <Button
                    id={`move-up-${item.id}`}
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move priority ${number} up`}
                  >
                    <ChevronUp aria-hidden="true" />
                  </Button>
                  <Button
                    id={`move-down-${item.id}`}
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full"
                    onClick={() => move(index, 1)}
                    disabled={index === items.length - 1}
                    aria-label={`Move priority ${number} down`}
                  >
                    <ChevronDown aria-hidden="true" />
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 size-10 shrink-0 rounded-full"
                  onClick={() => remove(index)}
                  aria-label={`Remove priority ${number}`}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="flex flex-wrap gap-3">
        <Button
          id="add-priority"
          variant="secondary"
          className="h-11 rounded-full px-5"
          onClick={add}
          disabled={atMax}
        >
          <Plus aria-hidden="true" />
          Add priority
        </Button>
        {edited && (
          <Button variant="ghost" className="h-11 rounded-full px-5" onClick={onRestore}>
            <RotateCcw aria-hidden="true" />
            Restore suggestions
          </Button>
        )}
      </div>
      {atMax && (
        <p className="-mt-3 text-sm text-muted-foreground">
          Up to {LIMITS.prioritiesMax} priorities.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="ghost" className="h-11 rounded-full px-5" onClick={onEditBriefing}>
            <Pencil aria-hidden="true" />
            Edit briefing
          </Button>
          <Button
            className="h-11 rounded-full px-6"
            onClick={generate}
            aria-disabled={!!blocker}
            aria-describedby={attempted && blocker ? "generate-blocker" : undefined}
          >
            <Sparkles aria-hidden="true" />
            {submitLabel}
          </Button>
        </div>
        {submitNote && !(attempted && blocker) && (
          <p className="text-right text-sm text-muted-foreground">{submitNote}</p>
        )}
        {attempted && blocker && (
          <p id="generate-blocker" role="alert" className="text-right text-sm text-destructive">
            {blocker}
          </p>
        )}
      </div>
    </section>
  )
}
