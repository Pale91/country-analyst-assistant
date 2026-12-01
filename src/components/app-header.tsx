import { Globe } from "lucide-react"

export function AppHeader() {
  return (
    <header className="bg-brand text-brand-foreground">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-2.5 px-4 pt-5 pb-28">
        <span
          className="flex size-8 items-center justify-center rounded-full bg-brand-muted text-brand"
          aria-hidden="true"
        >
          <Globe className="size-4.5" />
        </span>
        <span className="font-semibold">Analyst Assistant</span>
      </div>
    </header>
  )
}
