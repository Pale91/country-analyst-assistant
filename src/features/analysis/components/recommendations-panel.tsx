import { useEffect, useRef, type Ref } from "react"
import { AlertCircle, ArrowLeft, Copy, Loader2, RotateCw } from "lucide-react"
import { toast } from "sonner"
import { Markdown } from "@/components/markdown"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { ChatTurn, GenerationState } from "../state/generation-reducer"
import { FollowUpForm } from "./follow-up-form"

type RecommendationsPanelProps = {
  state: GenerationState
  onStop: () => void
  onRetry: () => void
  onRegenerate: () => void
  onFollowUp: (question: string) => void
  onBack: () => void
  headingRef?: Ref<HTMLHeadingElement>
}

const FOLLOW_THRESHOLD_PX = 48

export function RecommendationsPanel({
  state,
  onStop,
  onRetry,
  onRegenerate,
  onFollowUp,
  onBack,
  headingRef,
}: RecommendationsPanelProps) {
  const { status, turns, draft, error } = state
  const running = status === "running"
  // The first turn is the app's own "generate" instruction, not something the user typed.
  const visibleTurns = turns.slice(1)
  const latestAnswer = turns.findLast((turn) => turn.role === "assistant")
  const canRetry =
    status === "stopped" || status === "interrupted" || (status === "failed" && !!error?.retryable)

  const scrollRef = useRef<HTMLDivElement>(null)
  const followingRef = useRef(true)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Follow new text only while the user is at the bottom of the conversation; scrolling up stops it.
  function handleScroll() {
    const el = scrollRef.current
    if (el)
      followingRef.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_THRESHOLD_PX
  }

  // A new run (or its end, showing an alert) always brings the latest turn into view.
  useEffect(() => {
    followingRef.current = true
  }, [state.runId, status])

  useEffect(() => {
    const el = scrollRef.current
    if (el && followingRef.current) el.scrollTop = el.scrollHeight
  }, [draft, turns, status])

  // Stop unmounts when the run ends; give focus to the question box instead of losing it to <body>.
  useEffect(() => {
    if (!running && document.activeElement === document.body)
      textareaRef.current?.focus({ preventScroll: true })
  }, [running])

  async function copy() {
    if (!latestAnswer) return
    try {
      await navigator.clipboard.writeText(latestAnswer.content)
      toast.success("Copied to clipboard")
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.")
    }
  }

  return (
    <section aria-labelledby="recommendations-heading" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1
          id="recommendations-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold tracking-tight outline-none"
        >
          Recommendations
        </h1>
        {running && (
          <Badge variant="secondary">
            <Loader2 aria-hidden="true" className="animate-spin" />
            Generating
          </Badge>
        )}
      </div>

      {/* Fixed height, so the answer scrolls inside it and the controls below never move. */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        tabIndex={0}
        role="region"
        aria-label="Conversation"
        className="flex h-[55svh] min-h-72 flex-col gap-6 overflow-y-auto rounded-xl border bg-background p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
      >
        {visibleTurns.map((turn) => (
          <Turn key={turn.id} turn={turn} />
        ))}

        {running && (
          <div aria-busy="true">
            {draft ? (
              <Markdown streaming>{draft}</Markdown>
            ) : (
              <p className="flex items-center gap-2 text-muted-foreground">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                Writing recommendations…
              </p>
            )}
          </div>
        )}

        {status === "stopped" && !latestAnswer?.stopped && (
          <p className="text-sm text-muted-foreground">Stopped before any text arrived.</p>
        )}
        {status === "interrupted" && (
          <Alert className="border-warning bg-warning text-warning-foreground">
            <AlertCircle aria-hidden="true" />
            <AlertDescription className="text-warning-foreground">
              The connection dropped before the answer finished.
            </AlertDescription>
          </Alert>
        )}
        {status === "failed" && error && (
          <Alert variant="destructive" className="border-destructive-muted bg-destructive-muted">
            <AlertCircle aria-hidden="true" />
            <AlertDescription className="text-destructive">
              {error.message} <span className="font-mono text-xs opacity-80">{error.code}</span>
            </AlertDescription>
          </Alert>
        )}
      </div>

      <FollowUpForm
        running={running}
        disabled={!latestAnswer}
        onSubmit={onFollowUp}
        onStop={onStop}
        textareaRef={textareaRef}
      />

      {/* Always rendered and only disabled while streaming, so nothing shifts when a run starts or ends. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          className="h-11 rounded-full px-5"
          onClick={onBack}
          disabled={running}
        >
          <ArrowLeft aria-hidden="true" />
          Priorities
        </Button>
        <div className="flex flex-wrap justify-end gap-3">
          {canRetry ? (
            <Button className="h-11 rounded-full px-5" onClick={onRetry}>
              <RotateCw aria-hidden="true" />
              Retry
            </Button>
          ) : (
            <Button
              variant="secondary"
              className="h-11 rounded-full px-5"
              onClick={onRegenerate}
              disabled={running}
            >
              <RotateCw aria-hidden="true" />
              Regenerate
            </Button>
          )}
          <Button
            variant="secondary"
            className="h-11 rounded-full px-5"
            onClick={copy}
            disabled={running || !latestAnswer}
          >
            <Copy aria-hidden="true" />
            Copy
          </Button>
        </div>
      </div>
    </section>
  )
}

function Turn({ turn }: { turn: ChatTurn }) {
  if (turn.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] rounded-2xl bg-secondary px-4 py-3">
        <span className="sr-only">You asked: </span>
        <p className="whitespace-pre-wrap">{turn.content}</p>
      </div>
    )
  }
  return (
    <article className="flex flex-col gap-2">
      <Markdown>{turn.content}</Markdown>
      {turn.stopped && (
        <Badge variant="outline" className="self-start">
          Stopped
        </Badge>
      )}
    </article>
  )
}
