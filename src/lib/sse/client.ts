import { EventSourceParserStream } from "eventsource-parser/stream"

/**
 * Yields each event's `data`, JSON-decoded and passed through `parse` (e.g. a Zod schema's `parse`).
 * Throws if an event is not valid JSON or `parse` rejects it.
 */
export async function* readEvents<T>(
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
  parse: (data: unknown) => T,
): AsyncGenerator<T> {
  const reader = body
    // `TextDecoderStream` keeps multi-byte characters split across chunks intact.
    .pipeThrough(new TextDecoderStream())
    .pipeThrough(new EventSourceParserStream())
    .getReader()

  let finished = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) {
        finished = true
        return
      }
      yield parse(JSON.parse(value.data))
    }
  } finally {
    // The consumer stopped early (terminal event, error, break): stop the download too.
    if (!finished) await reader.cancel().catch(() => {})
  }
}
