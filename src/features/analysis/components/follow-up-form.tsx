import { useState, type FormEvent, type KeyboardEvent, type Ref } from "react"
import { ArrowUp, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { LIMITS } from "../types"

type FollowUpFormProps = {
  /** While an answer streams the box stays editable, so nothing typed is lost; the send button becomes Stop. */
  running: boolean
  /** No answer yet to follow up on. */
  disabled: boolean
  onSubmit: (question: string) => void
  onStop: () => void
  textareaRef?: Ref<HTMLTextAreaElement>
}

export function FollowUpForm({
  running,
  disabled,
  onSubmit,
  onStop,
  textareaRef,
}: FollowUpFormProps) {
  const [question, setQuestion] = useState("")
  const canSend = !running && !disabled && question.trim().length > 0

  function send(event?: FormEvent) {
    event?.preventDefault()
    if (!canSend) return
    onSubmit(question.trim())
    setQuestion("")
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter adds a line; skip while an IME is composing.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) send(event)
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-2">
      <Label htmlFor="follow-up" className="sr-only">
        Ask a follow-up question
      </Label>
      <div className="flex items-end gap-2">
        <Textarea
          id="follow-up"
          ref={textareaRef}
          rows={2}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          maxLength={LIMITS.messageContentMax}
          placeholder="Ask a follow-up question…"
          aria-describedby="follow-up-help"
          className="min-h-12 flex-1 resize-none rounded-xl bg-muted px-3.5 py-3"
        />
        {running ? (
          <Button
            key="stop"
            type="button"
            size="icon"
            variant="outline"
            className="size-11 shrink-0 rounded-full"
            onClick={onStop}
            aria-label="Stop generating"
          >
            <Square aria-hidden="true" className="size-3 fill-current" />
          </Button>
        ) : (
          <Button
            key="send"
            type="submit"
            size="icon"
            className="size-11 shrink-0 rounded-full"
            disabled={!canSend}
            aria-label="Send question"
          >
            <ArrowUp aria-hidden="true" />
          </Button>
        )}
      </div>
      <p id="follow-up-help" className="text-xs text-muted-foreground">
        {running
          ? "Generating… you can keep typing and send once it finishes."
          : "Enter to send, Shift+Enter for a new line."}
      </p>
    </form>
  )
}
