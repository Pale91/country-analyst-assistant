import { Streamdown, defaultRehypePlugins, type UrlTransform } from "streamdown"
import { cn } from "cn"

// Without `raw`, any HTML in the text is shown as text instead of being parsed.
const REHYPE_PLUGINS = [defaultRehypePlugins.sanitize, defaultRehypePlugins.harden]

// Only https and mailto links survive; anything else (javascript:, data:, relative) loses its href.
const safeUrl: UrlTransform = (url) => (/^(https:|mailto:)/i.test(url) ? url : "")

type MarkdownProps = {
  children: string
  /** True while text is still arriving, so half-written syntax renders cleanly. */
  streaming?: boolean
  className?: string
}

/** Renders untrusted model output. Every LLM answer goes through here so the same rules apply. */
export function Markdown({ children, streaming = false, className }: MarkdownProps) {
  return (
    <Streamdown
      mode={streaming ? "streaming" : "static"}
      isAnimating={streaming}
      rehypePlugins={REHYPE_PLUGINS}
      skipHtml
      disallowedElements={["img"]}
      urlTransform={safeUrl}
      controls={false}
      // Links are already limited to https, so render real links instead of confirm-dialog buttons.
      linkSafety={{ enabled: false }}
      className={cn("flex flex-col gap-3 leading-relaxed", className)}
    >
      {children}
    </Streamdown>
  )
}
